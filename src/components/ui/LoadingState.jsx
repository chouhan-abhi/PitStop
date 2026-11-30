import React from "react";
import TireLoader from "../Common/TireLoader";

const LoadingState = ({ message = "Loading...", className = "" }) => (
  <TireLoader size="md" message={message} className={className} />
);

export default LoadingState;
