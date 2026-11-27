"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";

type Card<TNotification = unknown> = {
  id: string | number;
  name: string;
  designation: string;
  content: React.ReactNode;
  notification?: TNotification; // Full notification object for delete
};

export const CardStack = <TNotification = unknown,>({
  items,
  offset,
  scaleFactor,
  onDelete,
}: {
  items: Card<TNotification>[];
  offset?: number;
  scaleFactor?: number;
  onDelete?: (notification: TNotification | undefined) => void;
}) => {
  const CARD_OFFSET = offset || 10;
  const SCALE_FACTOR = scaleFactor || 0.06;
  const [isHovered, setIsHovered] = useState(false);
  const [hoveredCardId, setHoveredCardId] = useState<string | number | null>(null);

  return (
    <div 
      className="relative w-48 lg:w-56 xl:w-64 2xl:w-80"
        style={{ 
        height: isHovered ? items.length * 80 + 40 : 64,
        zIndex: isHovered ? 1000 : 1,
        paddingBottom: isHovered ? 20 : 0
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {items.map((card, index) => {
        const stackedOffset = index * -CARD_OFFSET;
        const expandedOffset = -(index * 80);
        const currentOffset = isHovered ? expandedOffset : stackedOffset;
        const currentScale = isHovered ? 1 : 1 - index * SCALE_FACTOR;
        
        return (
          <motion.div
            key={card.id}
            className="absolute dark:bg-black bg-white h-16 w-48 lg:w-56 xl:w-64 2xl:w-80 rounded-lg p-2 lg:p-3 shadow-xl border border-neutral-200 dark:border-white/[0.1] shadow-black/[0.1] dark:shadow-white/[0.05] flex items-center cursor-pointer"
            style={{
              transformOrigin: "bottom center",
              bottom: 0,
            }}
            animate={{
              y: currentOffset,
              scale: currentScale,
              zIndex: isHovered ? items.length - index + 100 : items.length - index,
            }}
            transition={{
              duration: 0.25,
              ease: "easeOut"
            }}
            onMouseEnter={() => {
              setIsHovered(true);
              setHoveredCardId(card.id);
            }}
            onMouseLeave={() => {
              setHoveredCardId(null);
            }}
          >
            <div className="flex items-center w-full relative">
              {card.content}
              
              {/* Delete button - appears on hover */}
              {hoveredCardId === card.id && onDelete && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(card.notification);
                  }}
                  className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-colors z-10"
                  aria-label="Delete"
                >
                  <X size={14} />
                </motion.button>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};
