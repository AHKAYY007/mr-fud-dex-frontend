"use client";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { updateUsername } from "@/lib/api/updateUserProfile";
import toast from "react-hot-toast";

export default function EditProfileModal({
  isOpen,
  onClose,
  onSave,
  currentUsername,
  userAddress,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (newUsername: string) => void;
  currentUsername: string;
  userAddress: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const [username, setUsername] = useState("");

  useEffect(() => {
    setUsername(currentUsername);
  }, [currentUsername]);

  const isValidUsername = (name: string) => {
    const regex = /^[a-zA-Z0-9]{1,15}$/;
    return regex.test(name);
  };

  const handleSave = async () => {
    if (!isValidUsername(username)) {
      toast.error("Invalid username format.");
      return;
    }

    setLoading(true);
    try {
      await updateUsername(userAddress, username);
      toast.success("Username updated!");
      onSave(username);
      onClose();
    } catch (err) {
      toast.error("Failed to update username.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        modalRef.current &&
        event.target instanceof Node &&
        !modalRef.current.contains(event.target)
      ) {
        onClose();
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background bg-opacity-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            ref={modalRef}
            className="relative cardthreebg mx-4 p-6 rounded-lg w-full max-w-md shadow-xl text-white"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex w-full items-center justify-between gap-4 mb-4">
              <h2 className="text-lg md:text-xl font-bold">Edit Username</h2>
              <button
                onClick={onClose}
                className="text-white text-xs hover:opacity-80 transition-class bg-[#2121216b] cursor-pointer py-2 px-3 rounded-[4px]"
                aria-label="Close"
              >
                close
              </button>
            </div>

            <input
              title="name"
              type="text"
              value={username}
              onChange={(e) => {
                const value = e.target.value;
                setUsername(value);
                if (!isValidUsername(value)) {
                  setError(
                    "Username must be 1–15 characters, letters and numbers only.",
                  );
                } else {
                  setError(null);
                }
              }}
              className="w-full px-4 py-2 rounded-md input-bg border focus:border-[#38B9FF] text-white focus:outline-none"
            />

            <div className="text-xs text-[#FACC15] font-medium mt-2">
              {error || "Username should consist of alphabets, numbers"}
            </div>

            <button
              onClick={handleSave}
              disabled={!isValidUsername(username) || loading}
              className={`w-full mt-4 py-4 rounded text-sm flex items-center justify-center gap-2 ${
                isValidUsername(username) && !loading
                  ? "bg-[#00C3FE] hover:opacity-80 transition-class"
                  : "opacity-80 bg-[#00C3FE] cursor-not-allowed"
              }`}
            >
              {loading ? (
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
              ) : (
                "Save"
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
