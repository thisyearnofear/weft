'use client';

import { useState } from 'react';
import { useEncrypt } from '@zama-fhe/react-sdk';
import { BNB_PAYROLL, BNB_TESTNET_CHAIN_ID } from '@/lib/bnbPayroll';

export default function PayrollSdkCheckPage() {
  const encrypt = useEncrypt();
  const [result, setResult] = useState('');

  const run = async () => {
    setResult('running');
    try {
      const encrypted = await encrypt.mutateAsync({
        contractAddress: BNB_PAYROLL.payroll,
        userAddress: '0x0a411F7341999a763d642422eC14817b5186A8D7',
        values: [{ value: BigInt(1), type: 'euint32' }],
      });
      setResult(JSON.stringify({
        chainId: BNB_TESTNET_CHAIN_ID,
        encryptedValues: encrypted.encryptedValues,
        inputProofBytes: (encrypted.inputProof.length - 2) / 2,
        inputProofHexLength: encrypted.inputProof.length,
      }, null, 2));
    } catch (error) {
      setResult(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    }
  };

  return (
    <main style={{ padding: 32, fontFamily: 'monospace' }}>
      <h1>Zama browser SDK check</h1>
      <p>Development diagnostics: encrypts a harmless euint32 for the payroll contract without submitting a transaction.</p>
      <button type="button" onClick={run} disabled={encrypt.isPending}>{encrypt.isPending ? 'Encrypting…' : 'Run encryption check'}</button>
      <pre style={{ whiteSpace: 'pre-wrap', marginTop: 24 }}>{result}</pre>
    </main>
  );
}
