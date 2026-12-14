import React from "react";
import { motion } from "framer-motion";

const SectionAmbientMotion = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      <motion.div
        className="absolute w-80 h-80 rounded-full"
        style={{
          top: "22%",
          left: "10%",
          background: "radial-gradient(circle, rgba(21, 150, 92, 0.08) 0%, transparent 70%)"
        }}
        initial={{ opacity: 0, scale: 0.85 }}
        whileInView={{ opacity: 0.9, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.1 }}
      />

      <motion.div
        className="absolute w-96 h-96 rounded-full"
        style={{
          top: "42%",
          right: "8%",
          background: "radial-gradient(circle, rgba(242, 140, 40, 0.07) 0%, transparent 70%)"
        }}
        initial={{ opacity: 0, scale: 0.85 }}
        whileInView={{ opacity: 0.9, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.1 }}
      />

      <motion.div
        className="absolute w-72 h-72 rounded-full"
        style={{
          top: "65%",
          left: "15%",
          background: "radial-gradient(circle, rgba(21, 150, 92, 0.07) 0%, transparent 70%)"
        }}
        initial={{ opacity: 0, scale: 0.85 }}
        whileInView={{ opacity: 0.9, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.1 }}
      />

      <motion.div
        className="absolute w-80 h-80 rounded-full"
        style={{
          top: "88%",
          right: "12%",
          background: "radial-gradient(circle, rgba(242, 140, 40, 0.07) 0%, transparent 70%)"
        }}
        initial={{ opacity: 0, scale: 0.85 }}
        whileInView={{ opacity: 0.9, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.1 }}
      />
    </div>
  );
};

export default SectionAmbientMotion;
