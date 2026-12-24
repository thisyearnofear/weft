import { createConfig as createZamaConfig } from '@zama-fhe/react-sdk/wagmi';
import { bscTestnet as bscTestnetFhe, type FheChain } from '@zama-fhe/sdk/chains';
import { web } from '@zama-fhe/sdk/web';
import { wagmiConfig } from './providers';

const bscTestnetRpc = process.env.NEXT_PUBLIC_BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com';

const payrollFheChain = {
  ...bscTestnetFhe,
  network: bscTestnetRpc,
} as const satisfies FheChain;

export const zamaPayrollConfig = createZamaConfig({
  chains: [payrollFheChain],
  wagmiConfig,
  relayers: { [payrollFheChain.id]: web({ offloadWorker: '/zama-v14/encrypt.worker.js' }) },
});
