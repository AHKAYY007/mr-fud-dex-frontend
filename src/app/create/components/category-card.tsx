import React, { useState } from "react";
import { useCampaignForm } from "../context/campaignFormContext";

const CategoryCard: React.FC = () => {
  const [selected, setSelected] = useState<"MEME" | "AI" | null>(null);
  const {  setCampaignPayload } = useCampaignForm();

  const handleSelection = (category: "MEME" | "AI") => {
    setSelected(category);
    setCampaignPayload({ category });
  };


  return (
    
    <div className="cardthreebg text-white p-4 rounded-lg w-full shadow-md">
      <h4 className="text-sm font-semibold mb-4">Category</h4>
      <div className="flex gap-3">
        {["MEME", "AI"].map((option) => (
          <label
            key={option}
            className="flex items-center gap-3 cursor-pointer"
          >
            <input
              type="radio"
              name="category"
              value={option}
              checked={selected === option}
              onChange={() => handleSelection(option as "MEME" | "AI")}
              className="peer hidden"
            />
            <div
              className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                selected === option
                  ? "border-white"
                  : "border-white/40"
              }`}
            >
              {selected === option && (
                <div className="w-2 h-2 rounded-full bg-white" />
              )}
            </div>
            <span className="text-white">{option}</span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default CategoryCard;
