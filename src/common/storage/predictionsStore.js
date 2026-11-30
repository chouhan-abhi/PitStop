// src/common/storage/predictionsStore.js
import { useState, useEffect, useCallback } from "react";
import { getBucket } from "./index";

const predictionsBucket = getBucket("app", "prefs", "predictions");

export const RACE_RATING_TAGS = [
  "Wheel-to-Wheel",
  "Strategy Thriller",
  "Wet Chaos",
  "Late Drama",
  "Procession",
  "Masterclass",
];

const DEFAULT_DATA = {
  predictions: {}, // { [eventKey]: { p1, p2, p3, updatedAt } }
  ratings: {},     // { [eventKey]: { stars, tag, updatedAt } }
};

const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

const readStore = () => {
  try {
    const raw = predictionsBucket.getRecord("data");
    if (raw && typeof raw === "object") {
      return {
        predictions: raw.predictions || {},
        ratings: raw.ratings || {},
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_DATA;
};

const writeStore = (next) => {
  predictionsBucket.setRecord("data", next);
  notify();
};

export const scorePrediction = (pick, actualTop3 = []) => {
  if (!pick || !actualTop3 || actualTop3.length < 3) return null;
  const actualCodes = actualTop3.slice(0, 3).map((d) => String(d).toUpperCase());
  const picks = [pick.p1, pick.p2, pick.p3].map((d) => (d ? String(d).toUpperCase() : ""));

  let points = 0;
  let exactMatches = 0;
  picks.forEach((code, idx) => {
    if (!code) return;
    if (actualCodes[idx] === code) {
      points += 3;
      exactMatches += 1;
    } else if (actualCodes.includes(code)) {
      points += 1;
    }
  });

  return { points, exactMatches, maxPoints: 9 };
};

export const usePredictionsStore = () => {
  const [store, setStore] = useState(readStore);

  useEffect(() => {
    const onChange = () => setStore(readStore());
    listeners.add(onChange);
    return () => listeners.delete(onChange);
  }, []);

  const savePrediction = useCallback((eventKey, { p1, p2, p3 }) => {
    if (!eventKey) return;
    const current = readStore();
    writeStore({
      ...current,
      predictions: {
        ...current.predictions,
        [String(eventKey)]: {
          p1,
          p2,
          p3,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  }, []);

  const saveRating = useCallback((eventKey, { stars, tag }) => {
    if (!eventKey) return;
    const current = readStore();
    writeStore({
      ...current,
      ratings: {
        ...current.ratings,
        [String(eventKey)]: {
          stars: Number(stars) || 0,
          tag: tag || "",
          updatedAt: new Date().toISOString(),
        },
      },
    });
  }, []);

  return {
    predictions: store.predictions,
    ratings: store.ratings,
    savePrediction,
    saveRating,
  };
};
