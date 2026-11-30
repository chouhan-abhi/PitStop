import React from "react";
import TireLoader from "../Common/TireLoader";

export const Skeleton = ({ className = "" }) => (
  <div className={className}>
    <TireLoader size="sm" />
  </div>
);

export const SkeletonCard = ({ className = "" }) => (
  <div className={`cockpit-surface p-6 ${className}`}>
    <TireLoader size="md" message="Loading..." />
  </div>
);

export const SkeletonTable = ({ className = "" }) => (
  <div className={`cockpit-surface p-6 ${className}`}>
    <TireLoader size="md" message="Loading..." />
  </div>
);

export default Skeleton;
