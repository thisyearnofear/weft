# SPDX-License-Identifier: MIT
"""Tests for the ProofRail (Cardano) settlement rail adapter."""

import os
from unittest.mock import MagicMock, patch

import pytest

from agent.lib.domain.models import MilestoneStatus, VerdictPayload
from agent.lib.proofrail_settlement import ProofRailSettlement, _decode_escrow_datum
from agent.lib.settlement import SettlementRail, get_settlement_rail

SCRIPT = "addr_test1wryxpyy339aar3mkackl0klhva72j2tln4e85vqqeavk4agd2cc45"


def _hex(s: str) -> str:
    return s.encode("utf-8").hex()


def _key_cred(h: str) -> dict:
    return {"constructor": 0, "fields": [{"bytes": h}]}


def _escrow_datum(subject: str, deadline_ms: int) -> dict:
    return {
        "constructor": 0,
        "fields": [
            _key_cred("aaaa" * 7),
            {"bytes": "bbbb" * 7},
            {"bytes": _hex(subject)},
            {
                "list": [
                    {"constructor": 0, "fields": [{"bytes": _hex("approved")}, _key_cred("cccc" * 7)]},
                    {"constructor": 0, "fields": [{"bytes": _hex("rejected")}, _key_cred("aaaa" * 7)]},
                ]
            },
            {"int": deadline_ms},
        ],
    }


def _escrow_datum_v2(subject: str, deadline_ms: int, fee: dict | None = None) -> dict:
    d = _escrow_datum(subject, deadline_ms)
    if fee is None:
        d["fields"].append({"constructor": 1, "fields": []})
    else:
        d["fields"].append(
            {
                "constructor": 0,
                "fields": [
                    {
                        "constructor": 0,
                        "fields": [_key_cred(fee["hash"]), {"int": fee["bps"]}],
                    }
                ],
            }
        )
    return d


def _attestation_datum(subject: str, outcome: str) -> dict:
    return {
        "constructor": 0,
        "fields": [{"bytes": _hex(subject)}, {"bytes": _hex(outcome)}, {"int": 1}],
    }


def _live_utxo(subject: str, lovelace: str = "10000000", deadline_ms: int = 1_900_000_000_000) -> dict:
    return {
        "payment_addr": {"bech32": SCRIPT},
        "tx_hash": "aa" * 32,
        "tx_index": 0,
        "value": lovelace,
        "inline_datum": {"value": _escrow_datum(subject, deadline_ms)},
    }


def _history_tx(subject: str, *, settled: bool, tx_hash: str) -> dict:
    inputs = [
        {"payment_addr": {"bech32": "addr_test1wallet"}, "tx_hash": "fee", "tx_index": 0, "value": "2000000"},
    ]
    if settled:
        inputs.append(
            {
                "payment_addr": {"bech32": "addr_test1attestor"},
                "tx_hash": "att",
                "tx_index": 0,
                "value": "1500000",
                "inline_datum": {"value": _attestation_datum(subject, "approved")},
            }
        )
    inputs.append(
        {
            "payment_addr": {"bech32": SCRIPT},
            "tx_hash": "lock",
            "tx_index": 0,
            "value": "3000000",
            "inline_datum": {"value": _escrow_datum(subject, 1_800_000_000_000)},
        }
    )
    return {
        "tx_hash": tx_hash,
        "tx_timestamp": 1_800_000_000,
        "inputs": inputs,
        "plutus_contracts": [
            {"input": {"redeemer": {"datum": {"value": {"constructor": 0 if settled else 1, "fields": []}}}}}
        ],
    }


def _rail_with(responses: dict) -> ProofRailSettlement:
    calls = []

    def http_post(endpoint: str, payload: dict):
        calls.append(endpoint)
        return responses[endpoint]

    rail = ProofRailSettlement(http_post=http_post)
    rail._calls = calls  # type: ignore[attr-defined]
    return rail


class TestProtocol:
    def test_is_settlement_rail(self):
        assert isinstance(ProofRailSettlement(), SettlementRail)

    def test_name(self):
        assert ProofRailSettlement().name == "proofrail"


class TestFactory:
    def test_proofrail_env(self):
        with patch.dict(os.environ, {"WEFT_SETTLEMENT_RAIL": "proofrail"}):
            rail = get_settlement_rail()
            assert isinstance(rail, ProofRailSettlement)
            assert rail.name == "proofrail"

    def test_cardano_alias(self):
        with patch.dict(os.environ, {"WEFT_SETTLEMENT_RAIL": "cardano"}):
            rail = get_settlement_rail()
            assert isinstance(rail, ProofRailSettlement)


class TestReadMilestone:
    def test_live_utxo(self):
        rail = _rail_with({"/address_utxos": [_live_utxo("grant-m2-tranche")]})
        vm = rail.read_milestone("grant-m2-tranche")
        assert vm is not None
        assert vm.rail == "proofrail"
        assert vm.milestone_id == "grant-m2-tranche"
        assert vm.project_id == "grant-m2-tranche"
        assert vm.template_id == "proofrail.eutxo.v1"
        assert vm.deadline == 1_900_000_000
        assert vm.total_staked == "10000000"
        assert vm.status == MilestoneStatus.FUNDED
        assert vm.finalized is False and vm.verified is False and vm.released is False
        assert vm.parties.issuer == "aaaa" * 7
        assert vm.parties.builder == "cccc" * 7
        assert vm.parties.verifiers == ["bbbb" * 7]

    def test_settled_history(self):
        rail = _rail_with(
            {
                "/address_utxos": [],
                "/address_txs": [{"tx_hash": "cc" * 32}],
                "/tx_info": [_history_tx("m1", settled=True, tx_hash="cc" * 32)],
            }
        )
        vm = rail.read_milestone("m1")
        assert vm is not None
        assert vm.status == MilestoneStatus.RELEASED
        assert vm.finalized is True and vm.verified is True and vm.released is True
        assert vm.verified_votes == 1
        assert vm.final_evidence_root == "cc" * 32

    def test_refunded_history(self):
        rail = _rail_with(
            {
                "/address_utxos": [],
                "/address_txs": ["dd" * 32],
                "/tx_info": [_history_tx("m2", settled=False, tx_hash="dd" * 32)],
            }
        )
        vm = rail.read_milestone("m2")
        assert vm is not None
        assert vm.status == MilestoneStatus.REFUNDED
        assert vm.finalized is True and vm.verified is False and vm.released is False
        assert vm.verified_votes == 0

    def test_live_utxo_v2_datum(self):
        rail = ProofRailSettlement(script_address=SCRIPT)
        utxo = _live_utxo("grant-m2-tranche")
        utxo["inline_datum"]["value"] = _escrow_datum_v2(
            "grant-m2-tranche", 1_900_000_000_000, {"hash": "fee9" * 7, "bps": 100}
        )

        def post(endpoint, payload):
            assert endpoint == "/address_utxos"
            return [utxo]

        rail._post = post  # type: ignore[attr-defined]
        vm = rail.read_milestone("grant-m2-tranche")
        assert vm is not None
        assert vm.milestone_id == "grant-m2-tranche"
        assert vm.status == MilestoneStatus.FUNDED

    def test_decode_escrow_datum_v2(self):
        some = _escrow_datum_v2("s", 123, {"hash": "fee9" * 7, "bps": 100})
        d = _decode_escrow_datum(some)
        assert d is not None
        assert d["fee"] == {"recipient": "fee9" * 7, "bps": 100}
        none = _escrow_datum_v2("s", 123)
        d = _decode_escrow_datum(none)
        assert d is not None and d["fee"] is None
        v1 = _escrow_datum("s", 123)
        d = _decode_escrow_datum(v1)
        assert d is not None and d["fee"] is None

    def test_missing(self):
        rail = _rail_with({"/address_utxos": [], "/address_txs": [], "/tx_info": []})
        assert rail.read_milestone("nope") is None

    def test_transport_error(self):
        rail = ProofRailSettlement(http_post=lambda e, p: (_ for _ in ()).throw(IOError("down")))
        assert rail.read_milestone("m1") is None


class TestSubmitVerdict:
    def _ok_proc(self):
        proc = MagicMock()
        proc.returncode = 0
        proc.stdout = (
            "attestation aboard: " + "ef" * 32 + "\n"
            "at enterprise address: addr_test1wxyz\n"
        )
        proc.stderr = ""
        return proc

    def test_approved(self, tmp_path):
        (tmp_path / "scripts").mkdir()
        (tmp_path / "scripts" / "attest-enterprise.ts").write_text("//")
        rail = ProofRailSettlement(proofrail_offchain_dir=str(tmp_path))
        with patch("agent.lib.proofrail_settlement.subprocess.run", return_value=self._ok_proc()) as run:
            receipt = rail.submit_verdict(
                "grant-m2-tranche",
                VerdictPayload(did_complete=True, evidence_hash="weft:demo", verifier="weft-daemon"),
            )
        assert receipt.ok is True
        assert receipt.rail == "proofrail"
        assert receipt.action == "submit_verdict"
        assert receipt.reference == "ef" * 32
        assert receipt.raw["outcome"] == "approved"
        assert receipt.raw["attestorAddress"] == "addr_test1wxyz"
        args = run.call_args[0][0]
        assert args[-2:] == ["grant-m2-tranche", "approved"]
        assert run.call_args.kwargs["cwd"] == str(tmp_path)

    def test_rejected(self, tmp_path):
        (tmp_path / "scripts").mkdir()
        (tmp_path / "scripts" / "attest-enterprise.ts").write_text("//")
        rail = ProofRailSettlement(proofrail_offchain_dir=str(tmp_path))
        with patch("agent.lib.proofrail_settlement.subprocess.run", return_value=self._ok_proc()) as run:
            receipt = rail.submit_verdict("m1", VerdictPayload(did_complete=False, evidence_hash="x"))
        assert receipt.ok is True
        assert run.call_args[0][0][-1] == "rejected"

    def test_fails_closed_on_nonzero_exit(self, tmp_path):
        (tmp_path / "scripts").mkdir()
        (tmp_path / "scripts" / "attest-enterprise.ts").write_text("//")
        proc = MagicMock()
        proc.returncode = 1
        proc.stdout = ""
        proc.stderr = "boom"
        rail = ProofRailSettlement(proofrail_offchain_dir=str(tmp_path))
        with patch("agent.lib.proofrail_settlement.subprocess.run", return_value=proc):
            receipt = rail.submit_verdict("m1", VerdictPayload(did_complete=True, evidence_hash="x"))
        assert receipt.ok is False
        assert "boom" in receipt.error

    def test_fails_closed_missing_dir(self):
        rail = ProofRailSettlement(proofrail_offchain_dir="")
        receipt = rail.submit_verdict("m1", VerdictPayload(did_complete=True, evidence_hash="x"))
        assert receipt.ok is False
        assert "off-chain dir" in receipt.error

    def test_unsupported_ops_name_cli(self):
        rail = ProofRailSettlement()
        r = rail.create_milestone(
            milestone_id="m1", project_id="p", template_id="t", deadline=0,
            metadata_hash="", builder="b", verifiers=[], observers=[],
        )
        assert r.ok is False and "cli.ts create" in r.error
        assert "cli.ts settle" in rail.release("m1").error
        assert "cli.ts refund" in rail.refund("m1").error
        assert "cli.ts create" in rail.stake("m1", funder="f", amount="1").error


class TestFromEnv:
    def test_defaults(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("PROOFRAIL_OFFCHAIN_DIR", None)
            rail = ProofRailSettlement.from_env()
            assert rail.koios_url == "https://preprod.koios.rest/api/v1"
            assert rail.script_address.startswith("addr_test1")

    def test_env_overrides(self):
        env = {
            "PROOFRAIL_KOIOS_URL": "http://localhost:9/",
            "PROOFRAIL_SCRIPT_ADDRESS": "addr_x",
            "PROOFRAIL_OFFCHAIN_DIR": "/tmp/nope",
            "PROOFRAIL_MNEMONIC": "words words",
        }
        with patch.dict(os.environ, env):
            rail = ProofRailSettlement.from_env()
            assert rail.koios_url == "http://localhost:9"
            assert rail.script_address == "addr_x"
            assert rail.proofrail_offchain_dir == "/tmp/nope"
            assert rail.mnemonic == "words words"
