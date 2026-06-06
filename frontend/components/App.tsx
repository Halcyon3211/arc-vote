"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "desc", type: "string" }, { name: "durationHours", type: "uint256" }], outputs: [] },
  { name: "vote", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "support", type: "bool" }], outputs: [] },
  { name: "getProposal", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "description", type: "string" }, { name: "yesVotes", type: "uint256" }, { name: "noVotes", type: "uint256" }, { name: "endTime", type: "uint256" }, { name: "executed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "hasVoted", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "user", type: "address" }], outputs: [{ type: "bool" }, { type: "bool" }] },
  { name: "totalProposals", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "isActive", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"browse"|"create">("browse");
  const [viewId, setViewId] = useState("0");
  const [form, setForm] = useState({ title: "", desc: "", hours: "24" });

  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalProposals" });
  const { data: proposal, refetch: rProposal } = useReadContract({ address: ADDR, abi: ABI, functionName: "getProposal", args: [BigInt(viewId || "0")] });
  const { data: active } = useReadContract({ address: ADDR, abi: ABI, functionName: "isActive", args: [BigInt(viewId || "0")] });
  const { data: voteStatus, refetch: rVote } = useReadContract({ address: ADDR, abi: ABI, functionName: "hasVoted", args: proposal && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!proposal && !!address } });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  useEffect(() => {
    if (!isSuccess) return;
    rTotal(); rProposal(); rVote();
    setForm({ title: "", desc: "", hours: "24" }); reset(); setTab("browse");
  }, [isSuccess]); // eslint-disable-line

  const busy = isPending || isConfirming;
  const totalVotes = proposal ? Number(proposal.yesVotes + proposal.noVotes) : 0;
  const yesPercent = totalVotes > 0 && proposal ? Math.round(Number(proposal.yesVotes) * 100 / totalVotes) : 0;
  const hasVoted = voteStatus?.[0];
  const myVote = voteStatus?.[1];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🗳️</span>
          <span className="font-bold text-lg">Arc Vote</span>
          <span className="text-xs bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} proposals</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-indigo-400 to-purple-500 bg-clip-text text-transparent">Governance 🗳️</h1>
          <p className="text-gray-400 text-sm">Vote on proposals on-chain with Arc</p>
        </div>

        {busy && <div className="text-center text-sm text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}

        <div className="flex gap-2">
          {(["browse","create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-indigo-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t === "create" ? "New Proposal" : "Browse"}</button>
          ))}
        </div>

        {tab === "create" && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wider">Title</label>
              <input value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))} placeholder="Should we add feature X?" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wider">Description</label>
              <textarea value={form.desc} onChange={e => setForm(f=>({...f,desc:e.target.value}))} rows={3} placeholder="Detailed explanation..." className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 resize-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wider">Duration</label>
              <div className="flex gap-2">
                {[["1","1h"],["24","1d"],["72","3d"],["168","7d"]].map(([h,l]) => (
                  <button key={h} onClick={() => setForm(f=>({...f,hours:h}))} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${form.hours===h?"bg-indigo-500 border-indigo-500 text-white":"bg-gray-800 border-gray-700 text-gray-400 hover:border-indigo-500"}`}>{l}</button>
                ))}
              </div>
            </div>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [form.title, form.desc, BigInt(form.hours||"1")] })} disabled={!isConnected||busy||!form.title} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:opacity-90 disabled:opacity-40 transition-all">
              {busy ? "Creating..." : "Create Proposal 🗳️"}
            </button>
          </div>
        )}

        {tab === "browse" && (
          <div className="space-y-4">
            <input value={viewId} onChange={e => setViewId(e.target.value)} placeholder="Proposal ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500" />
            {proposal && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <div><h3 className="font-bold text-lg">{proposal.title}</h3><p className="text-xs text-gray-500">by {fmt(proposal.creator)}</p></div>
                  <span className={`text-xs px-2 py-1 rounded-full font-semibold ${active?"bg-indigo-500/20 text-indigo-400":"bg-gray-700 text-gray-400"}`}>{active?"Active":"Ended"}</span>
                </div>
                <p className="text-sm text-gray-400">{proposal.description}</p>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-green-400 font-semibold">✅ Yes: {proposal.yesVotes.toString()}</span><span className="text-red-400 font-semibold">❌ No: {proposal.noVotes.toString()}</span></div>
                  {totalVotes > 0 && (
                    <div className="h-3 bg-gray-800 rounded-full overflow-hidden flex">
                      <div className="h-full bg-green-500 rounded-l-full transition-all" style={{ width: `${yesPercent}%` }} />
                      <div className="h-full bg-red-500 rounded-r-full transition-all" style={{ width: `${100-yesPercent}%` }} />
                    </div>
                  )}
                  <div className="text-xs text-gray-600 text-center">{totalVotes} total votes</div>
                </div>

                {hasVoted && <div className="text-center text-sm font-semibold">{myVote ? "✅ You voted Yes" : "❌ You voted No"}</div>}

                {active && !hasVoted && isConnected && (
                  <div className="flex gap-3">
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "vote", args: [BigInt(viewId), true] })} disabled={busy} className="flex-1 py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"✅ Vote Yes"}</button>
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "vote", args: [BigInt(viewId), false] })} disabled={busy} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-400 disabled:opacity-40">{busy?"...":"❌ Vote No"}</button>
                  </div>
                )}
                {!isConnected && <div className="text-center text-gray-600 text-sm">Connect wallet to vote</div>}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">
        Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">Arc Network</a>
      </footer>
    </div>
  );
}
