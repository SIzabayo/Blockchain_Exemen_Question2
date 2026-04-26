// Centralized network/contract config for the dApp.
// All values read from Vite env (.env) so the same code works for any deployment.
export const ALCHEMY_SEPOLIA_URL =
  import.meta.env.VITE_ALCHEMY_SEPOLIA_URL ||
  'https://eth-sepolia.g.alchemy.com/v2/43BB0KpCnJSqwnBmX4EkO';

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS ||
  '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';

export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 11155111);

export const ABI = [
  'function shipmentTemperatures(uint256) public view returns (uint256)',
  'function temperatureThreshold() public view returns (uint256)',
  'function updateStatus(uint256 shipmentId, uint256 temp) public',
  'event TemperatureAlert(uint256 indexed shipmentId, uint256 temperature)',
];
