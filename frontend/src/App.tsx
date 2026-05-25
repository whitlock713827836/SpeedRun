import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#f97316";

const ABI = [
  { name: "createChallenge", type: "function", stateMutability: "payable", inputs: [{ name: "name", type: "string" }, { name: "description", type: "string" }, { name: "durationDays", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "submitRun", type: "function", stateMutability: "nonpayable", inputs: [{ name: "challengeId", type: "uint256" }, { name: "time", type: "uint256" }], outputs: [] },
  { name: "claimPrize", type: "function", stateMutability: "nonpayable", inputs: [{ name: "challengeId", type: "uint256" }], outputs: [] },
  { name: "getChallenge", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "name", type: "string" }, { name: "description", type: "string" }, { name: "prize", type: "uint256" }, { name: "deadline", type: "uint256" }, { name: "topRunner", type: "address" }, { name: "bestTime", type: "uint256" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "totalChallenges", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
};

function ChallengeCard({ id }: { id: bigint }) {
  const { address } = useAccount();
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getChallenge", args: [id] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  const [runTime, setRunTime] = useState("");
  if (!data) return null;
  const [, name, description, prize, deadline, topRunner, bestTime, claimed] = data as [string, string, string, bigint, bigint, string, bigint, boolean, bigint];
  const ended = Date.now() / 1000 > Number(deadline);
  const isWinner = address?.toLowerCase() === topRunner.toLowerCase();
  const hasRecord = bestTime < BigInt(2) ** BigInt(256) - BigInt(1);
  const formatTime = (s: bigint) => s >= BigInt(2) ** BigInt(255) ? "No record" : `${Math.floor(Number(s) / 60)}:${String(Number(s) % 60).padStart(2, "0")}`;
  return (
    <div style={s.card}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>🏃 {name}</span>
        <span style={{ color: ACCENT, fontWeight: 700 }}>{formatEther(prize)} ETH prize</span>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8 }}>{description}</div>
      <div style={{ display: "flex", gap: 16, fontSize: 13, marginBottom: 12 }}>
        <span style={{ color: "#4ade80" }}>🏆 Best: {formatTime(bestTime)}</span>
        {hasRecord && <span style={{ color: "#64748b" }}>By {topRunner.slice(0, 8)}...</span>}
        <span style={{ color: ended ? "#fb7185" : "#64748b" }}>{ended ? "Ended" : `${Math.ceil((Number(deadline) - Date.now() / 1000) / 86400)}d left`}</span>
      </div>
      {!ended && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input style={{ ...s.input, width: 120, marginBottom: 0 }} value={runTime} onChange={e => setRunTime(e.target.value)} placeholder="Seconds" type="number" />
          <button style={{ ...s.btn, opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "submitRun", args: [id, BigInt(runTime || "0")] })} disabled={isPending || isLoading}>
            Submit Run
          </button>
        </div>
      )}
      {ended && isWinner && !claimed && (
        <button style={s.btn} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "claimPrize", args: [id] })}>Claim Prize 🏆</button>
      )}
      {claimed && <span style={{ fontSize: 12, color: "#4ade80" }}>✓ Prize Claimed</span>}
    </div>
  );
}

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"challenges" | "create">("challenges");
  const [form, setForm] = useState({ name: "", description: "", days: "7", prize: "0.1" });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalChallenges" });
  const ids = Array.from({ length: Number(total ?? 0) }, (_, i) => BigInt(i)).reverse().slice(0, 10);

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div><div style={s.title}>⚡ SpeedRun</div><div style={{ fontSize: 13, color: "#64748b" }}>Competitive time trials • {total?.toString() ?? 0} challenges</div></div>
        <ConnectButton />
      </div>
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to compete or create challenges</div> : (
        <>
          <div style={s.tabs}>
            <button style={s.tab(tab === "challenges")} onClick={() => setTab("challenges")}>Challenges</button>
            <button style={s.tab(tab === "create")} onClick={() => setTab("create")}>Create Challenge</button>
          </div>
          {tab === "challenges" && <div>{ids.map(id => <ChallengeCard key={id.toString()} id={id} />)}</div>}
          {tab === "create" && (
            <div style={s.card}>
              <label style={s.label}>Challenge Name</label>
              <input style={s.input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Speed challenge name..." />
              <label style={s.label}>Description</label>
              <textarea style={{ ...s.input, minHeight: 80, resize: "vertical" as const }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What's the task? How is time measured?" />
              <label style={s.label}>Prize Pool (ETH)</label>
              <input type="number" style={s.input} value={form.prize} onChange={e => setForm({ ...form, prize: e.target.value })} step="0.01" />
              <label style={s.label}>Duration (days)</label>
              <input type="number" style={s.input} value={form.days} onChange={e => setForm({ ...form, days: e.target.value })} />
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "createChallenge", args: [form.name, form.description, BigInt(form.days || "7")], value: parseEther(form.prize || "0") })} disabled={isPending || confirming}>
                {isPending || confirming ? "Creating..." : "Create Challenge"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
