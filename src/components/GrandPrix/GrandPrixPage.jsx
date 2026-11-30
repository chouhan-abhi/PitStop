// src/components/GrandPrix/GrandPrixPage.jsx
import React from "react";
import { useEvents } from "../Events/useEvents";
import GrandPrixHub from "./GrandPrixHub";
import ShimmerLoader from "../Common/ShimmerLoader";

export const GrandPrixPage = ({ year = "2026" }) => {
  const { data: eventsData, isLoading } = useEvents(year, null);

  if (isLoading) {
    return (
      <div className="app-shell py-6">
        <ShimmerLoader />
      </div>
    );
  }

  return (
    <div className="app-shell py-4 sm:py-6 animate-apple-fade-in">
      <GrandPrixHub eventsData={eventsData} year={year} />
    </div>
  );
};

export default GrandPrixPage;
