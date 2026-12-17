# SPDX-License-Identifier: MIT
"""ProofRail settlement rail — Cardano eUTXO proof-gated escrow.

Reads live/historical escrow state from the ProofRail `escrow` validator on
preprod via Koios, and emits attestations by shelling out to the ProofRail
off-chain CLI (`off-chain/scripts/attest-enterprise.ts`). The seam is one
attestation payload `(subject_id, outcome, evidence_hash)` — the same shape
the other rails consume.

  WEFT_SETTLEMENT_RAIL=proofrail
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from .domain.models import (
    MilestoneParties,
    MilestoneStatus,
    MilestoneViewModel,
    SettlementReceipt,
    VerdictPayload,
)

DEFAULT_KOIOS_URL = "https://preprod.koios.rest/api/v1"
DEFAULT_SCRIPT_ADDRESS = "addr_test1wryxpyy339aar3mkackl0klhva72j2tln4e85vqqeavk4agd2cc45"

_TX_HASH_RE = re.compile(r"attestation aboard:\s*([0-9a-fA-F]{64})")
_ENTERPRISE_RE = re.compile(r"at enterprise address:\s*(\S+)")


def _default_offchain_dir() -> str:
    sibling = Path(__file__).resolve().parents[3] / "proofrail" / "off-chain"
    return str(sibling) if (sibling / "scripts" / "attest-enterprise.ts").exists() else ""


def _hex_to_str(hex_str: str) -> str:
    try:
        return bytes.fromhex(hex_str).decode("utf-8", errors="replace")
    except ValueError:
        return ""


def _credential_hash(cred: Any) -> str:
    """PaymentCredential constr (0=key, 1=script) → inner bytes hash."""
    if not isinstance(cred, dict):
        return ""
    fields = cred.get("fields")
    if isinstance(fields, list) and fields and isinstance(fields[0], dict):
        return str(fields[0].get("bytes", ""))
    return ""


def _decode_escrow_datum(value: Any) -> Optional[Dict[str, Any]]:
    """Inline EscrowDatum: constr 0, [sponsor, attestor, subject_id, payouts,
    deadline] (v1, 5 fields) or [.., deadline, fee] (v2, 6 fields) where fee is
    Option<FeeConfig>: constr 0 [constr 0 [cred, bps]] = Some, constr 1 = None."""
    if not isinstance(value, dict) or value.get("constructor") != 0:
        return None
    fields = value.get("fields")
    if not isinstance(fields, list) or len(fields) not in (5, 6):
        return None
    sponsor, attestor, subject, payouts, deadline = fields[:5]
    if not isinstance(subject, dict) or not isinstance(deadline, dict):
        return None
    payout_list = payouts.get("list") if isinstance(payouts, dict) else None
    beneficiary = ""
    if isinstance(payout_list, list) and payout_list:
        first = payout_list[0]
        pf = first.get("fields") if isinstance(first, dict) else None
        if isinstance(pf, list) and len(pf) >= 2:
            beneficiary = _credential_hash(pf[1])
    fee = None
    if len(fields) == 6:
        opt = fields[5]
        if not isinstance(opt, dict):
            return None
        if opt.get("constructor") == 0:
            ofields = opt.get("fields")
            inner = ofields[0] if isinstance(ofields, list) and ofields else None
            if not isinstance(inner, dict):
                return None
            ifields = inner.get("fields")
            if not isinstance(ifields, list) or len(ifields) != 2:
                return None
            bps = ifields[1]
            if not isinstance(bps, dict):
                return None
            fee = {"recipient": _credential_hash(ifields[0]), "bps": int(bps.get("int", 0))}
        elif opt.get("constructor") != 1:
            return None
    return {
        "sponsor": _credential_hash(sponsor),
        "attestor": attestor.get("bytes", "") if isinstance(attestor, dict) else "",
        "subject_id": _hex_to_str(subject.get("bytes", "")),
        "beneficiary": beneficiary,
        "deadline_ms": int(deadline.get("int", 0)),
        "fee": fee,
    }


def _decode_attestation_datum(value: Any) -> Optional[Dict[str, str]]:
    """AttestationDatum: constr 0, [subject_id, outcome, nonce]."""
    if not isinstance(value, dict) or value.get("constructor") != 0:
        return None
    fields = value.get("fields")
    if not isinstance(fields, list) or len(fields) != 3:
        return None
    subject, outcome = fields[0], fields[1]
    if not isinstance(subject, dict) or not isinstance(outcome, dict):
        return None
    return {
        "subject_id": _hex_to_str(subject.get("bytes", "")),
        "outcome": _hex_to_str(outcome.get("bytes", "")),
    }


def _input_address(tx_input: Any) -> str:
    addr = tx_input.get("payment_addr") if isinstance(tx_input, dict) else None
    if isinstance(addr, dict):
        return str(addr.get("bech32", ""))
    return ""


def _input_datum(tx_input: Any) -> Any:
    datum = tx_input.get("inline_datum") if isinstance(tx_input, dict) else None
    if isinstance(datum, dict):
        return datum.get("value")
    return None


class ProofRailSettlement:
    """SettlementRail over the ProofRail escrow validator (Cardano preprod)."""

    name = "proofrail"

    def __init__(
        self,
        *,
        koios_url: str = DEFAULT_KOIOS_URL,
        script_address: str = DEFAULT_SCRIPT_ADDRESS,
        proofrail_offchain_dir: str = "",
        attestor_address: str = "",
        mnemonic: str = "",
        timeout: int = 180,
        http_post: Optional[Callable[[str, Dict[str, Any]], Any]] = None,
    ) -> None:
        self.koios_url = koios_url.rstrip("/")
        self.script_address = script_address
        self.proofrail_offchain_dir = proofrail_offchain_dir
        self.attestor_address = attestor_address
        self.mnemonic = mnemonic
        self.timeout = timeout
        self._http_post = http_post

    @classmethod
    def from_env(cls) -> "ProofRailSettlement":
        return cls(
            koios_url=os.environ.get("PROOFRAIL_KOIOS_URL", DEFAULT_KOIOS_URL),
            script_address=os.environ.get("PROOFRAIL_SCRIPT_ADDRESS", DEFAULT_SCRIPT_ADDRESS),
            proofrail_offchain_dir=os.environ.get("PROOFRAIL_OFFCHAIN_DIR", "") or _default_offchain_dir(),
            attestor_address=os.environ.get("PROOFRAIL_ATTESTOR_ADDRESS", ""),
            mnemonic=os.environ.get("PROOFRAIL_MNEMONIC") or os.environ.get("MNEMONIC", ""),
            timeout=int(os.environ.get("PROOFRAIL_TIMEOUT", "180")),
        )

    # --- transport ----------------------------------------------------------

    def _post(self, endpoint: str, payload: Dict[str, Any]) -> Any:
        if self._http_post is not None:
            return self._http_post(endpoint, payload)
        req = urllib.request.Request(
            f"{self.koios_url}{endpoint}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310 (koios endpoint)
            return json.loads(resp.read().decode("utf-8"))

    # --- read ----------------------------------------------------------------

    def read_milestone(self, milestone_id: str) -> Optional[MilestoneViewModel]:
        try:
            live = self._read_live(milestone_id)
            if live is not None:
                return live
            return self._read_history(milestone_id)
        except Exception:
            return None

    def _read_live(self, milestone_id: str) -> Optional[MilestoneViewModel]:
        utxos = self._post(
            "/address_utxos",
            {"_addresses": [self.script_address], "_extended": True},
        )
        if not isinstance(utxos, list):
            return None
        for utxo in utxos:
            datum = _decode_escrow_datum(_input_datum(utxo))
            if datum is None or datum["subject_id"] != milestone_id:
                continue
            lovelace = utxo.get("value", "0") if isinstance(utxo, dict) else "0"
            return MilestoneViewModel(
                milestone_id=milestone_id,
                rail=self.name,
                project_id=milestone_id,
                template_id="proofrail.eutxo.v1",
                metadata_hash="",
                deadline=int(datum["deadline_ms"] // 1000),
                total_staked=str(lovelace),
                status=MilestoneStatus.FUNDED,
                finalized=False,
                verified=False,
                released=False,
                verifier_count=1,
                verified_votes=0,
                quorum=1,
                final_evidence_root="",
                parties=MilestoneParties(
                    issuer=datum["sponsor"],
                    builder=datum["beneficiary"],
                    verifiers=[datum["attestor"]] if datum["attestor"] else [],
                ),
            )
        return None

    def _read_history(self, milestone_id: str) -> Optional[MilestoneViewModel]:
        txs = self._post("/address_txs", {"_addresses": [self.script_address]})
        hashes: List[str] = []
        if isinstance(txs, list):
            for t in txs[:50]:
                if isinstance(t, str):
                    hashes.append(t)
                elif isinstance(t, dict) and isinstance(t.get("tx_hash"), str):
                    hashes.append(t["tx_hash"])
        if not hashes:
            return None
        infos = self._post(
            "/tx_info",
            {"_tx_hashes": hashes, "_inputs": True, "_scripts": True},
        )
        if not isinstance(infos, list):
            return None
        for tx in infos:
            if not isinstance(tx, dict):
                continue
            inputs = tx.get("inputs")
            if not isinstance(inputs, list):
                continue
            escrow_input = None
            datum = None
            for tx_input in inputs:
                if _input_address(tx_input) != self.script_address:
                    continue
                d = _decode_escrow_datum(_input_datum(tx_input))
                if d is not None and d["subject_id"] == milestone_id:
                    escrow_input = tx_input
                    datum = d
                    break
            if escrow_input is None or datum is None:
                continue

            settled = False
            for tx_input in inputs:
                if tx_input is escrow_input:
                    continue
                att = _decode_attestation_datum(_input_datum(tx_input))
                if att and att["subject_id"] == milestone_id:
                    settled = True
                    break
            if not settled:
                for c in tx.get("plutus_contracts") or []:
                    value = (
                        (c.get("input") or {}).get("redeemer") or {}
                    ).get("datum", {}).get("value") if isinstance(c, dict) else None
                    if isinstance(value, dict) and value.get("constructor") == 0:
                        settled = True
                        break

            tx_hash = str(tx.get("tx_hash", ""))
            return MilestoneViewModel(
                milestone_id=milestone_id,
                rail=self.name,
                project_id=milestone_id,
                template_id="proofrail.eutxo.v1",
                metadata_hash="",
                deadline=int(datum["deadline_ms"] // 1000),
                total_staked=str(escrow_input.get("value", "0")),
                status=MilestoneStatus.RELEASED if settled else MilestoneStatus.REFUNDED,
                finalized=True,
                verified=settled,
                released=settled,
                verifier_count=1,
                verified_votes=1 if settled else 0,
                quorum=1,
                final_evidence_root=tx_hash,
                parties=MilestoneParties(
                    issuer=datum["sponsor"],
                    builder=datum["beneficiary"],
                    verifiers=[datum["attestor"]] if datum["attestor"] else [],
                ),
            )
        return None

    # --- write ---------------------------------------------------------------

    def submit_verdict(self, milestone_id: str, verdict: VerdictPayload) -> SettlementReceipt:
        outcome = "approved" if verdict.did_complete else "rejected"
        script = (
            Path(self.proofrail_offchain_dir) / "scripts" / "attest-enterprise.ts"
            if self.proofrail_offchain_dir
            else None
        )
        if script is None or not script.exists():
            return SettlementReceipt(
                ok=False,
                rail=self.name,
                milestone_id=milestone_id,
                action="submit_verdict",
                error="proofrail off-chain dir not found (set PROOFRAIL_OFFCHAIN_DIR)",
            )
        env = dict(os.environ)
        if self.mnemonic:
            env["MNEMONIC"] = self.mnemonic
        try:
            proc = subprocess.run(
                ["npx", "tsx", "scripts/attest-enterprise.ts", milestone_id, outcome],
                cwd=self.proofrail_offchain_dir,
                env=env,
                capture_output=True,
                text=True,
                timeout=self.timeout,
            )
        except Exception as e:
            return SettlementReceipt(
                ok=False,
                rail=self.name,
                milestone_id=milestone_id,
                action="submit_verdict",
                error=str(e),
            )
        if proc.returncode != 0:
            return SettlementReceipt(
                ok=False,
                rail=self.name,
                milestone_id=milestone_id,
                action="submit_verdict",
                error=(proc.stderr or proc.stdout or "attest-enterprise failed").strip()[-500:],
            )
        tx_match = _TX_HASH_RE.search(proc.stdout or "")
        addr_match = _ENTERPRISE_RE.search(proc.stdout or "")
        tx_hash = tx_match.group(1) if tx_match else ""
        enterprise_addr = addr_match.group(1) if addr_match else ""
        if not tx_hash:
            return SettlementReceipt(
                ok=False,
                rail=self.name,
                milestone_id=milestone_id,
                action="submit_verdict",
                error="attestation submitted but no tx hash in output",
                raw={"stdout": (proc.stdout or "")[-500:]},
            )
        return SettlementReceipt(
            ok=True,
            rail=self.name,
            milestone_id=milestone_id,
            action="submit_verdict",
            reference=tx_hash,
            raw={
                "subjectId": milestone_id,
                "outcome": outcome,
                "evidenceHash": verdict.evidence_hash,
                "attestorAddress": enterprise_addr,
            },
        )

    def create_milestone(
        self,
        *,
        milestone_id: str,
        project_id: str,
        template_id: str,
        deadline: int,
        metadata_hash: str,
        builder: str,
        verifiers: List[str],
        observers: List[str],
        quorum: int = 2,
    ) -> SettlementReceipt:
        return SettlementReceipt(
            ok=False,
            rail=self.name,
            milestone_id=milestone_id,
            action="create_milestone",
            error="ProofRail create is handled by off-chain/src/cli.ts create; not via ProofRailSettlement v1",
        )

    def stake(self, milestone_id: str, *, funder: str, amount: str) -> SettlementReceipt:
        return SettlementReceipt(
            ok=False,
            rail=self.name,
            milestone_id=milestone_id,
            action="stake",
            error="ProofRail stake is atomic with create (off-chain/src/cli.ts create); not via ProofRailSettlement v1",
        )

    def release(self, milestone_id: str) -> SettlementReceipt:
        return SettlementReceipt(
            ok=False,
            rail=self.name,
            milestone_id=milestone_id,
            action="release",
            error="ProofRail release is settle via off-chain/src/cli.ts settle; not via ProofRailSettlement v1",
        )

    def refund(self, milestone_id: str) -> SettlementReceipt:
        return SettlementReceipt(
            ok=False,
            rail=self.name,
            milestone_id=milestone_id,
            action="refund",
            error="ProofRail refund is via off-chain/src/cli.ts refund; not via ProofRailSettlement v1",
        )

