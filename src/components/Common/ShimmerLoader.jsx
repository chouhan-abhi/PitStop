// src/components/Common/ShimmerLoader.jsx
import React from "react";
import TireLoader from "./TireLoader";

const ShimmerLoader = ({ compact = false, message = "Loading..." }) => (
  <TireLoader size={compact ? "sm" : "md"} message={compact ? "" : message} />
);

export default ShimmerLoader;
