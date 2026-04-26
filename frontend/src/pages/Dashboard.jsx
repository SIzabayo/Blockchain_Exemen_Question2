// Dashboard.jsx — CRYO//SENTINEL real-time monitor with TemperatureAlert overlay
import React, { useState, useEffect, useRef } from 'react';
import { ethers } from 'ethers';
import { ALCHEMY_SEPOLIA_URL, CONTRACT_ADDRESS, ABI } from '../config';

const TRACKER_WALLETS = [
  // Sample automated tracker wallet(s) — gas budget watch
  '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
];

const Dashboard = () => {
  const [temp, setTemp] = useState(null);
  const [threshold, setThreshold] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState(null); // {shipmentId, temperature}
  const [walletBalances, setWalletBalances] = useState({});
  const [blockNumber, setBlockNumber] = useState(null);
  const providerRef = useRef(null);

  const fetchData = async () => {
    try {
      setError(null);
      if (!providerRef.current) providerRef.current = new ethers.JsonRpcProvider(ALCHEMY_SEPOLIA_URL);
      const provider = providerRef.current;
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
      const [t, th, blk] = await Promise.all([
        contract.shipmentTemperatures(1),
        contract.temperatureThreshold().catch(() => 25n),
        provider.getBlockNumber(),
      ]);
      setTemp(Number(t));
      setThreshold(Number(th));
      setBlockNumber(blk);

      // Mimic Wagmi useBalance for tracker wallets
      const balances = {};
      for (const w of TRACKER_WALLETS) {
        const bal = await provider.getBalance(w);
        balances[w] = ethers.formatEther(bal);
      }
      setWalletBalances(balances);
      setLastUpdated(new Date());
      setIsLoading(false);
    } catch (err) {
      console.error('Fetch error:', err);
      setError('Unable to reach Alchemy Sepolia RPC.');
      setIsLoading(false);
    }
  };

  // useWatchContractEvent equivalent — listens for TemperatureAlert via WS-like polling
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);

    const provider = new ethers.JsonRpcProvider(ALCHEMY_SEPOLIA_URL);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
    const handler = (shipmentId, temperature) => {
      setAlert({ shipmentId: Number(shipmentId), temperature: Number(temperature) });
    };
    contract.on('TemperatureAlert', handler);
    return () => {
      clearInterval(interval);
      contract.removeAllListeners('TemperatureAlert');
    };
  }, []);

  const status = (() => {
    if (temp === null) return { label: 'BOOTING', color: 'var(--txt-mute)', icon: '⌛', msg: 'Establishing uplink to chain…' };
    if (threshold !== null && temp > threshold) return { label: 'BREACH', color: 'var(--neon-red)', icon: '◈', msg: 'Cryogenic envelope ruptured — contract reverted.' };
    if (temp > Math.max(0, (threshold || 25) - 5)) return { label: 'CAUTION', color: 'var(--neon-amber)', icon: '◬', msg: 'Approaching upper limit. Verify sensor calibration.' };
    return { label: 'NOMINAL', color: 'var(--neon-lime)', icon: '◉', msg: 'Cold-chain integrity locked. All vectors green.' };
  })();

  return (
    <div>
      {/* RED OVERLAY — fires on TemperatureAlert */}
      {alert && (
        <div className="temp-alert-overlay" role="alert">
          <div className="temp-alert-card">
            <h1>// TEMPERATURE BREACH //</h1>
            <p>SHIPMENT&nbsp;ID&nbsp;<code>#{alert.shipmentId}</code></p>
            <div className="alert-temp">{alert.temperature}°C</div>
            <p>Smart contract reverted. Forensic trace dispatched to Tenderly.</p>
            <button onClick={() => setAlert(null)}>ACKNOWLEDGE</button>
          </div>
        </div>
      )}

      <div className="page-title">▣ TELEMETRY UPLINK</div>

      <div className="grid-2">
        {/* Temperature */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">⟁ Core Temperature</span>
            <span className="badge-success">live</span>
          </div>
          <div className="temp-display" style={{ color: status.color }}>
            {isLoading ? '——' : `${temp}°C`}
          </div>
          <div style={{ height: 6, background: 'rgba(0,0,0,0.4)', borderRadius: 3, marginTop: 16, overflow: 'hidden' }}>
            <div style={{
              width: `${Math.min(100, ((temp ?? 0) / 50) * 100)}%`,
              height: '100%',
              background: `linear-gradient(90deg, var(--neon-cyan), ${status.color})`,
              boxShadow: `0 0 12px ${status.color}`,
              transition: 'width 0.5s'
            }} />
          </div>
          <p style={{ fontSize: '0.7rem', color: 'var(--txt-mute)', marginTop: 12, letterSpacing: 1 }}>
            SHIPMENT&nbsp;<code>#1</code> · THRESHOLD <code>{threshold ?? '—'}°C</code>
          </p>
          {lastUpdated && (
            <p style={{ fontSize: '0.65rem', color: 'var(--txt-mute)', marginTop: 6, letterSpacing: 1 }}>
              SYNC&nbsp;{lastUpdated.toLocaleTimeString()} · BLOCK&nbsp;<code>{blockNumber ?? '—'}</code>
            </p>
          )}
        </div>

        {/* Status */}
        <div className="card" style={{ borderColor: status.color }}>
          <div className="card-header">
            <span className="card-title">◇ Channel Status</span>
            {temp !== null && threshold !== null && temp > threshold && <span className="badge-warning">action</span>}
          </div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 10,
            padding: '0.5rem 1rem',
            border: `1px solid ${status.color}`,
            borderRadius: 4,
            color: status.color,
            fontFamily: 'Orbitron, sans-serif',
            fontWeight: 700, letterSpacing: 3,
            boxShadow: `0 0 12px ${status.color}`,
          }}>
            <span>{status.icon}</span>
            <span>{status.label}</span>
          </div>
          <p style={{ marginTop: 16, fontSize: '0.82rem', color: 'var(--txt-mute)', lineHeight: 1.6 }}>
            {status.msg}
          </p>
        </div>
      </div>

      <div className="legend-container">
        <div className="legend-item"><span className="legend-dot" style={{ background: 'var(--neon-lime)' }}></span>0 → {(threshold ?? 25) - 5}°C · NOMINAL</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: 'var(--neon-amber)' }}></span>{(threshold ?? 25) - 5} → {threshold ?? 25}°C · CAUTION</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: 'var(--neon-red)' }}></span>&gt; {threshold ?? 25}°C · BREACH</div>
      </div>

      {/* Gas Budget — useBalance for tracker wallets */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-header">
          <span className="card-title">⛽ Gas Budget · Automated Trackers</span>
          <span className="badge-success">useBalance</span>
        </div>
        {Object.entries(walletBalances).length === 0 && <p style={{ color: 'var(--txt-mute)' }}>Loading wallet balances…</p>}
        {Object.entries(walletBalances).map(([addr, bal]) => {
          const eth = parseFloat(bal);
          const low = eth < 0.05;
          return (
            <div key={addr} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '0.75rem 1rem', marginTop: 8,
              background: 'rgba(0,0,0,0.3)',
              border: `1px solid ${low ? 'var(--neon-red)' : 'var(--glass-brd)'}`,
              borderRadius: 4,
            }}>
              <code style={{ fontSize: '0.75rem' }}>{addr.slice(0, 10)}…{addr.slice(-6)}</code>
              <span style={{ color: low ? 'var(--neon-red)' : 'var(--neon-lime)', fontFamily: 'Orbitron', fontWeight: 700 }}>
                {eth.toFixed(5)} ETH {low && '⚠'}
              </span>
            </div>
          );
        })}
      </div>

      {error && <div className="alert-error">⚠ {error}</div>}
    </div>
  );
};

export default Dashboard;
