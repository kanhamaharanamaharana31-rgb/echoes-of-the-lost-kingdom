import React, { useState } from 'react';
import { X } from 'lucide-react';
import { getItemCount, ITEMS, RECIPES } from '../game/catalog';
import { InventorySlot, ItemId } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface InventoryModalProps {
  inventory: InventorySlot[];
  onUseItem: (itemId: ItemId) => { ok: boolean; message: string };
  onCraft: (recipeId: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  onUseItem,
  onCraft,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<ItemId | null>(inventory[0]?.itemId ?? null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedDef = selectedId ? ITEMS[selectedId] : null;
  const selectedQty = selectedId ? getItemCount(inventory, selectedId) : 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div
        role="dialog"
        aria-label="Inventory and Crafting"
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto bg-[#101813] border border-[#d4a853]/45 rounded-lg shadow-2xl p-5 sm:p-6 text-[#f3efe6]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f3d485]">
              Explorer Satchel &amp; Crafting
            </h2>
            <p className="text-xs text-[#9fa99f] mt-0.5">
              Inspect collected resources, consume survival supplies, or craft gear.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Inventory"
            onClick={onClose}
            className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div className="mb-4 px-3 py-2 rounded bg-[#1b2c22] border border-[#34d399]/40 text-xs text-[#a7f3d0]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Inventory Grid & Details */}
          <div>
            <h3 className="text-sm font-semibold text-[#d4a853] mb-3">
              Inventory ({inventory.length} items)
            </h3>

            {inventory.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#9fa99f] border border-white/10 rounded-md">
                Your satchel is empty. Explore the realm to gather timber, herbs, rations, and relics.
              </div>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 mb-4">
                {inventory.map((slot) => {
                  const def = ITEMS[slot.itemId];
                  const isSel = selectedId === slot.itemId;
                  return (
                    <button
                      key={slot.itemId}
                      type="button"
                      onClick={() => setSelectedId(slot.itemId)}
                      className={`relative p-2.5 rounded-md border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#1c2b22] border-[#d4a853]'
                          : 'bg-[#141f19] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <ItemIcon itemId={slot.itemId} className="w-7 h-7" />
                      <span className="text-[11px] text-[#e5e8e1] truncate w-full text-center">
                        {def.name.split(' ')[0]}
                      </span>
                      <span className="absolute top-1 right-1.5 font-mono-tabular text-[10px] text-[#f3d485]">
                        {slot.quantity}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedDef && selectedQty > 0 && (
              <div className="p-4 rounded-md bg-[#141f19] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-[#f7f2e7]">{selectedDef.name}</span>
                    <span className="text-xs text-[#9fa99f]">
                      · {selectedDef.category} · Qty {selectedQty}
                    </span>
                  </div>
                  <p className="text-xs text-[#c2c9c0] mt-1 leading-relaxed">
                    {selectedDef.description}
                  </p>
                </div>
                {selectedDef.usable && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = onUseItem(selectedDef.id);
                      setFeedback(res.message);
                    }}
                    className="px-4 py-2 rounded-md bg-[#d4a853] hover:bg-[#e5bc6a] text-[#111510] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Use Item
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Crafting Workbench */}
          <div>
            <h3 className="text-sm font-semibold text-[#d4a853] mb-3">Crafting Workbench</h3>
            <div className="flex flex-col gap-3">
              {RECIPES.map((recipe) => {
                const canCraft = recipe.ingredients.every(
                  (ing) => getItemCount(inventory, ing.itemId) >= ing.quantity
                );
                return (
                  <div
                    key={recipe.id}
                    className="p-3.5 rounded-md bg-[#141f19] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded bg-[#0c130f] border border-white/10 shrink-0">
                        <ItemIcon itemId={recipe.outputId} className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f7f2e7]">{recipe.name}</div>
                        <p className="text-xs text-[#a9b3a8] mt-0.5">{recipe.description}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] font-mono-tabular">
                          {recipe.ingredients.map((ing) => {
                            const have = getItemCount(inventory, ing.itemId);
                            const enough = have >= ing.quantity;
                            return (
                              <span
                                key={ing.itemId}
                                className={enough ? 'text-emerald-300' : 'text-red-300'}
                              >
                                {ITEMS[ing.itemId].name}: {have}/{ing.quantity}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canCraft}
                      onClick={() => {
                        const res = onCraft(recipe.id);
                        setFeedback(res.message);
                      }}
                      className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        canCraft
                          ? 'bg-[#34d399] text-[#091c14] hover:bg-[#4ade80] cursor-pointer'
                          : 'bg-white/10 text-white/35 cursor-not-allowed'
                      }`}
                    >
                      Craft
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
