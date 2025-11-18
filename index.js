import React, { useState, useEffect } from "react";
import {
  ConnectButton,
  useCurrentAccount,
  useSignAndExecuteTransaction,
} from "@mysten/dapp-kit";
import { Transaction } from "@mysten/sui/transactions";

// TODO: put your real Move module here

// Make sure you have something like:
// import { useState, useEffect } from "react";
// import { Transaction } from "@mysten/sui/transactions";
// import { useCurrentAccount, useSignAndExecuteTransaction, ConnectButton } from "@mysten/dapp-kit";

// Also define these somewhere above:
const PACKAGE_ID = "0x...";         // your package
const MODULE_NAME = "nft_module";   // your NFT module
const MINT_FN = "mint_nft";         // your mint function

// For SUI deposit/withdraw/borrow
const LENDING_MODULE = "lending";   // example module name
const DEPOSIT_FN = "deposit_sui";
const WITHDRAW_FN = "withdraw_sui";
const BORROW_FN = "borrow_sui";

const App = () => {
  // ---------- WALLET VIA dApp KIT ----------
  const currentAccount = useCurrentAccount();
  const walletAddress = currentAccount?.address || null;

  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction();

  // ---------- FORM STATE (NFT) ----------
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [attributes, setAttributes] = useState([{ trait_type: "", value: "" }]);
  const [isMinting, setIsMinting] = useState(false);
  const [txHash, setTxHash] = useState(null);

  // ---------- FORM STATE (SUI LENDING) ----------
  const [suiAmount, setSuiAmount] = useState(""); // in SUI (user-facing)
  const [isDepositing, setIsDepositing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [isBorrowing, setIsBorrowing] = useState(false);
  const [defiTxHash, setDefiTxHash] = useState(null);

  // Handle image preview
  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
    }
  };

  const handleAttributeChange = (index, key, value) => {
    const updated = [...attributes];
    updated[index][key] = value;
    setAttributes(updated);
  };

  const addAttributeRow = () => {
    setAttributes([...attributes, { trait_type: "", value: "" }]);
  };

  const removeAttributeRow = (index) => {
    if (attributes.length === 1) return;
    const updated = attributes.filter((_, i) => i !== index);
    setAttributes(updated);
  };

  // --------- Helper: convert SUI -> MIST (1 SUI = 1e9 MIST) ----------
  const toMist = (amountStr) => {
    const num = Number(amountStr);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error("Invalid amount");
    }
    return BigInt(Math.floor(num * 1e9)); // u64
  };

  // ---------- NFT MINT ----------
  const handleMint = async (e) => {
    e.preventDefault();

    if (!walletAddress) {
      alert("Connect your Sui wallet first.");
      return;
    }
    if (!imageFile) {
      alert("Please upload an image or media file.");
      return;
    }

    setIsMinting(true);
    setTxHash(null);

    try {
      // 1️⃣ TODO: Upload image + metadata to IPFS / storage
      const imageUrl = "https://example.com/your-image-url-or-ipfs-hash";

      // 2️⃣ Build the Sui transaction calling your Move mint function
      const tx = new Transaction();

      tx.moveCall({
        target: `${PACKAGE_ID}::${MODULE_NAME}::${MINT_FN}`,
        arguments: [
          tx.pure.string(name),
          tx.pure.string(description),
          tx.pure.string(imageUrl),
        ],
      });

      // 3️⃣ Ask the connected wallet to sign & execute
      signAndExecuteTransaction(
        {
          transaction: tx,
        },
        {
          onSuccess: (result) => {
            console.log("Executed transaction:", result);
            setTxHash(result.digest);
            alert("NFT minted on Sui! ✅");
          },
          onError: (err) => {
            console.error("Mint failed:", err);
            alert("Something went wrong while minting.");
          },
          onSettled: () => {
            setIsMinting(false);
          },
        }
      );
    } catch (err) {
      console.error(err);
      alert("Unexpected error while building transaction.");
      setIsMinting(false);
    }
  };

  // ---------- DEPOSIT / WITHDRAW / BORROW HANDLERS ----------
  const commonDefiHandler = async (type) => {
    if (!walletAddress) {
      alert("Connect your Sui wallet first.");
      return;
    }

    if (!suiAmount) {
      alert("Enter SUI amount first.");
      return;
    }

    let setFlag;
    if (type === "deposit") setFlag = setIsDepositing;
    if (type === "withdraw") setFlag = setIsWithdrawing;
    if (type === "borrow") setFlag = setIsBorrowing;

    setFlag(true);
    setDefiTxHash(null);

    try {
      const amountInMist = toMist(suiAmount);

      const tx = new Transaction();

      if (type === "deposit") {
        // 🔹 TODO: change arguments/target to match your Move function
        tx.moveCall({
          target: `${PACKAGE_ID}::${LENDING_MODULE}::${DEPOSIT_FN}`,
          arguments: [
            tx.pure.address(walletAddress),
            tx.pure.u64(amountInMist),
          ],
        });
      } else if (type === "withdraw") {
        tx.moveCall({
          target: `${PACKAGE_ID}::${LENDING_MODULE}::${WITHDRAW_FN}`,
          arguments: [
            tx.pure.address(walletAddress),
            tx.pure.u64(amountInMist),
          ],
        });
      } else if (type === "borrow") {
        tx.moveCall({
          target: `${PACKAGE_ID}::${LENDING_MODULE}::${BORROW_FN}`,
          arguments: [
            tx.pure.address(walletAddress),
            tx.pure.u64(amountInMist),
          ],
        });
      }

      signAndExecuteTransaction(
        {
          transaction: tx,
        },
        {
          onSuccess: (result) => {
            console.log("DeFi tx result:", result);
            setDefiTxHash(result.digest);
            alert(
              type === "deposit"
                ? "Deposited SUI successfully! ✅"
                : type === "withdraw"
                ? "Withdrawal successful! ✅"
                : "Borrow transaction successful! ✅"
            );
          },
          onError: (err) => {
            console.error("DeFi tx failed:", err);
            alert("Something went wrong with the transaction.");
          },
          onSettled: () => {
            setIsDepositing(false);
            setIsWithdrawing(false);
            setIsBorrowing(false);
          },
        }
      );
    } catch (err) {
      console.error(err);
      alert("Unexpected error while building transaction.");
      setIsDepositing(false);
      setIsWithdrawing(false);
      setIsBorrowing(false);
    }
  };

  const handleDeposit = (e) => {
    e.preventDefault();
    commonDefiHandler("deposit");
  };

  const handleWithdraw = (e) => {
    e.preventDefault();
    commonDefiHandler("withdraw");
  };

  const handleBorrow = (e) => {
    e.preventDefault();
    commonDefiHandler("borrow");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-slate-900/80 border border-slate-800 rounded-3xl shadow-2xl backdrop-blur-md p-6 md:p-8 space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              NFT Minting Studio (Sui)
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Create and mint NFTs, deposit SUI, withdraw, and borrow — all on
              Sui in one place.
            </p>
          </div>

          {/* dApp Kit Connect Button */}
          <ConnectButton />
        </header>

        <div className="grid lg:grid-cols-[3fr,2fr] gap-6 items-start">
          {/* LEFT SIDE: Mint + DeFi actions */}
          <div className="space-y-4">
            {/* Mint form */}
            <form
              onSubmit={handleMint}
              className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-5"
            >
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-semibold">Mint New NFT</h2>
                <span className="text-xs px-2 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                  Step 1 · Metadata
                </span>
              </div>

              {/* Name */}
              <div className="space-y-1">
                <label className="text-sm text-slate-300">Name</label>
                <input
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-indigo-400"
                  placeholder="Example: Galactic Tiger #001"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-sm text-slate-300">Description</label>
                <textarea
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-indigo-400 min-h-[80px]"
                  placeholder="A unique digital collectible that lives on the blockchain..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {/* Image upload */}
              <div className="space-y-2">
                <label className="text-sm text-slate-300">Image / Media</label>
                <div className="flex items-center justify-between gap-3">
                  <label className="flex-1 cursor-pointer">
                    <div className="flex items-center justify-center w-full rounded-xl border border-dashed border-slate-700 bg-slate-900 px-3 py-4 text-xs text-slate-400 hover:border-indigo-400 hover:text-indigo-300 transition">
                      <div className="text-center">
                        <p className="font-medium">Click to upload</p>
                        <p className="text-[11px] mt-1">
                          PNG, JPG, GIF, or MP4 · Max ~50MB
                        </p>
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/*,video/mp4"
                      className="hidden"
                      onChange={handleImageChange}
                      required
                    />
                  </label>
                </div>
              </div>

              {/* Attributes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-slate-300">
                    Attributes (optional)
                  </label>
                  <button
                    type="button"
                    onClick={addAttributeRow}
                    className="text-[11px] px-2 py-1 rounded-full border border-slate-600 hover:border-indigo-400 hover:text-indigo-300 transition"
                  >
                    + Add Attribute
                  </button>
                </div>

                <div className="space-y-2">
                  {attributes.map((attr, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-[1.5fr,1.5fr,auto] gap-2 items-center"
                    >
                      <input
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs outline-none focus:border-indigo-400"
                        placeholder="Trait type (e.g., Background)"
                        value={attr.trait_type}
                        onChange={(e) =>
                          handleAttributeChange(
                            index,
                            "trait_type",
                            e.target.value
                          )
                        }
                      />
                      <input
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs outline-none focus:border-indigo-400"
                        placeholder="Value (e.g., Purple)"
                        value={attr.value}
                        onChange={(e) =>
                          handleAttributeChange(index, "value", e.target.value)
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeAttributeRow(index)}
                        className="text-[11px] px-2 py-1 rounded-full border border-slate-700 hover:border-red-500/70 hover:text-red-300 transition"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mint button */}
              <button
                type="submit"
                disabled={!walletAddress || isMinting || !name || !imageFile}
                className="w-full rounded-xl py-2.5 text-sm font-semibold bg-indigo-500 hover:bg-indigo-400 disabled:bg-slate-700 disabled:text-slate-400 transition mt-2"
              >
                {walletAddress
                  ? isMinting
                    ? "Minting on Sui..."
                    : "Mint NFT"
                  : "Connect Wallet to Mint"}
              </button>

              <p className="text-[11px] text-slate-500">
                Your media and metadata will be uploaded to decentralized
                storage (e.g., IPFS), and the NFT will be minted on Sui using
                your connected wallet.
              </p>
            </form>

            {/* SUI Deposit / Withdraw / Borrow */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-semibold">SUI Vault</h2>
                <span className="text-xs px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                  Deposit · Withdraw · Borrow
                </span>
              </div>

              <div className="space-y-2">
                <label className="text-sm text-slate-300">
                  Amount (in SUI)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.000000001"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-emerald-400"
                  placeholder="e.g., 0.5"
                  value={suiAmount}
                  onChange={(e) => setSuiAmount(e.target.value)}
                />
                <p className="text-[11px] text-slate-500">
                  This will be converted to MIST (1 SUI = 1,000,000,000 MIST)
                  inside the transaction.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={handleDeposit}
                  disabled={!walletAddress || isDepositing}
                  className="rounded-xl py-2 text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 transition"
                >
                  {isDepositing ? "Depositing..." : "Deposit"}
                </button>
                <button
                  onClick={handleWithdraw}
                  disabled={!walletAddress || isWithdrawing}
                  className="rounded-xl py-2 text-sm font-semibold bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 transition"
                >
                  {isWithdrawing ? "Withdrawing..." : "Withdraw"}
                </button>
                <button
                  onClick={handleBorrow}
                  disabled={!walletAddress || isBorrowing}
                  className="rounded-xl py-2 text-sm font-semibold bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400 transition"
                >
                  {isBorrowing ? "Borrowing..." : "Borrow"}
                </button>
              </div>

              <div className="text-[11px] text-slate-500">
                <p>Connected wallet: {walletAddress || "Not connected"}</p>
                {defiTxHash && (
                  <p className="mt-1 text-emerald-300 break-all">
                    Last DeFi Tx Digest: {defiTxHash}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: Preview + Tx status */}
          <div className="space-y-4">
            {/* Preview card */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-slate-200 mb-3">
                Live Preview
              </h3>

              <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
                {/* Image */}
                <div className="aspect-square bg-slate-800 flex items-center justify-center">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="NFT preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-slate-500">
                      Upload an image to preview
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-3 space-y-1">
                  <p className="text-sm font-semibold truncate">
                    {name || "NFT Name"}
                  </p>
                  <p className="text-[11px] text-slate-400 line-clamp-2">
                    {description || "Your NFT description will appear here."}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Creator: {walletAddress || "Not connected"}
                  </p>
                </div>

                {/* Attributes */}
                {attributes.filter((a) => a.trait_type && a.value).length >
                  0 && (
                  <div className="px-3 pb-3">
                    <p className="text-[11px] text-slate-400 mb-1">
                      Attributes
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {attributes
                        .filter((a) => a.trait_type && a.value)
                        .map((a, i) => (
                          <span
                            key={i}
                            className="text-[10px] px-2 py-1 rounded-full bg-slate-800 border border-slate-700"
                          >
                            {a.trait_type}:{" "}
                            <span className="text-indigo-300">{a.value}</span>
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tx status */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 space-y-2">
              <h3 className="text-sm font-semibold text-slate-200">
                Minting Status
              </h3>
              {!txHash && !isMinting && (
                <p className="text-slate-500">
                  No transaction yet. Fill in the details and click{" "}
                  <span className="text-indigo-300 font-medium">Mint NFT</span>.
                </p>
              )}
              {isMinting && (
                <p className="text-indigo-300">
                  ⏳ Minting in progress... Confirm the transaction in your
                  wallet.
                </p>
              )}
              {txHash && !isMinting && (
                <p className="text-emerald-300 break-all">
                  ✅ Minted! Sui Tx Digest: {txHash}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
