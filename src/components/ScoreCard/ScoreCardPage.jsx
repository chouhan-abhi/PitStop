import React, { useMemo, useState } from "react";
import { SlidersHorizontal, Trophy, TrendingUp, EyeOff } from "lucide-react";

import TireLoader from "../Common/TireLoader";

import ProgressionChart from "./ProgressionChart";
import { useDriverStandings } from "./useDriverStandings";
import { useConstructorStandings } from "./useConstructorStandings";
import { useRaceResults } from "./useRaceResults";
import { useDriverRegistry } from "../../common/drivers/useDriverRegistry";
import { usePersonalization } from "../../common/storage/personalizationStore";
import PageShell from "../ui/PageShell";
import Surface from "../ui/Surface";
import DataTable from "../ui/DataTable";
import DriverAvatar from "../Common/DriverAvatar";
import CountryFlag from "../ui/CountryFlag";
import DataStatusBanner from "../ui/DataStatusBanner";
import { getTeamColorBorder } from "../../common/utils/colors";
import { teamNameToColor } from "../../common/drivers/driverRegistry";

/* ── ToggleBar ───────────────────────────────────────────── */
const ToggleBar = ({ activeTab, setActiveTab }) => (
  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04]">
    {[
      { key: "drivers", label: "Drivers" },
      { key: "constructors", label: "Constructors" },
    ].map((tab) => {
      const active = activeTab === tab.key;
      return (
        <button
          key={tab.key}
          type="button"
          onClick={() => setActiveTab(tab.key)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[36px] ${
            active ? "bg-white text-black" : "text-zinc-400 hover:text-white"
          }`}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);

const ScoreCardPage = ({ year }) => {
  const [activeTab, setActiveTab] = useState("drivers");
  const scoreYear = year || String(new Date().getFullYear());

  const { data: driverStandings, dataMeta: driverMeta, isLoading: standingsLoading, isError: standingsError, error: standingsErrObj } = useDriverStandings(scoreYear);
  const { data: constructorStandings, dataMeta: constructorMeta, isLoading: constructorsLoading, isError: constructorsError, error: constructorsErrObj } = useConstructorStandings(scoreYear);
  const { data: raceResults, dataMeta: raceMetaData, isLoading: resultsLoading, isError: resultsError, error: resultsErrObj } = useRaceResults(scoreYear);
  const { data: seasonDrivers } = useDriverRegistry(null, null, { year: scoreYear });

  const [h2hDriver1, setH2hDriver1] = useState(null);
  const [h2hDriver2, setH2hDriver2] = useState(null);
  const [simAdded1, setSimAdded1] = useState(25); // Default P1 simulated
  const [simAdded2, setSimAdded2] = useState(18); // Default P2 simulated

  const { favoriteTeamObj, favoriteDrivers, spoilerMode } = usePersonalization();
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);

  const driversById = useMemo(() => {
    const map = new Map();
    (seasonDrivers || []).forEach((d) => {
      if (d.driverId) map.set(d.driverId, d);
    });
    return map;
  }, [seasonDrivers]);

  const rounds = useMemo(() => {
    if (!raceResults?.length) return [];
    return [...raceResults]
      .sort((a, b) => Number(a.round) - Number(b.round))
      .map((race) => ({ round: race.round, label: race.raceName?.split(" ")[0] || `R${race.round}` }));
  }, [raceResults]);

  const progression = useMemo(() => {
    const driverMap = new Map();
    const constructorMap = new Map();
    if (!raceResults?.length) return { driverMap, constructorMap };

    const sortedRaces = [...raceResults].sort((a, b) => Number(a.round) - Number(b.round));
    sortedRaces.forEach((race, raceIndex) => {
      (race.Results || []).forEach((result) => {
        const points = Number(result.points || 0);
        const driverId = result?.Driver?.driverId;
        const constructorId = result?.Constructor?.constructorId;
        if (driverId) {
          if (!driverMap.has(driverId)) driverMap.set(driverId, Array(raceIndex + 1).fill(0));
          const series = driverMap.get(driverId);
          series[raceIndex] = (series[raceIndex - 1] || 0) + points;
        }
        if (constructorId) {
          if (!constructorMap.has(constructorId)) constructorMap.set(constructorId, Array(raceIndex + 1).fill(0));
          const series = constructorMap.get(constructorId);
          series[raceIndex] = (series[raceIndex - 1] || 0) + points;
        }
      });
    });
    return { driverMap, constructorMap };
  }, [raceResults]);

  const leaderPoints = Number(driverStandings?.[0]?.points || 0);

  const driverRows = useMemo(() => {
    if (!driverStandings?.length) return [];
    return driverStandings.map((row) => {
      const id = row.Driver?.driverId;
      const enriched = driversById.get(id);
      return {
        id,
        position: row.position,
        driver: `${row.Driver?.givenName || ""} ${row.Driver?.familyName || ""}`.trim(),
        enriched,
        constructor: row.Constructors?.[0]?.name || "-",
        team_colour: enriched?.team_colour || teamNameToColor(row.Constructors?.[0]?.name),
        points: Number(row.points || 0),
        wins: Number(row.wins || 0),
        gap: leaderPoints - Number(row.points || 0),
      };
    });
  }, [driverStandings, driversById, leaderPoints]);

  const constructorRows = useMemo(() => {
    if (!constructorStandings?.length) return [];
    return constructorStandings.map((row) => ({
      id: row.Constructor?.constructorId,
      position: row.position,
      constructor: row.Constructor?.name || "-",
      team_colour: teamNameToColor(row.Constructor?.name),
      points: Number(row.points || 0),
      wins: Number(row.wins || 0),
    }));
  }, [constructorStandings]);

  const driverSeries = useMemo(
    () =>
      driverRows.map((row) => {
        const raw = progression.driverMap.get(row.id) || [];
        const points = raw.length ? [...raw] : [];
        if (points.length) points[points.length - 1] = row.points;
        return {
          id: row.id,
          name: row.driver,
          points,
          color: getTeamColorBorder(row.team_colour),
        };
      }),
    [driverRows, progression.driverMap]
  );

  const teamSeries = useMemo(
    () =>
      constructorRows.map((row) => {
        const raw = progression.constructorMap.get(row.id) || [];
        const points = raw.length ? [...raw] : [];
        if (points.length) points[points.length - 1] = row.points;
        return {
          id: row.id,
          name: row.constructor,
          points,
          color: getTeamColorBorder(row.team_colour),
        };
      }),
    [constructorRows, progression.constructorMap]
  );

  const isLoading = standingsLoading || constructorsLoading || resultsLoading;
  const isError = standingsError || constructorsError || resultsError;
  const hasAnyData = Boolean(driverRows.length || constructorRows.length);
  const errorMessage = standingsErrObj?.message || constructorsErrObj?.message || resultsErrObj?.message || "Unable to load standings";

  const combinedMeta = useMemo(() => {
    const metas = [driverMeta, constructorMeta, raceMetaData].filter(Boolean);
    if (!metas.length) return null;
    return {
      isStale: metas.some((m) => m?.isStale),
      warning: metas.map((m) => m?.warning).find(Boolean) || (isError ? errorMessage : null),
      source: metas.map((m) => m?.source).find(Boolean) || null,
      fetchedAt: metas.map((m) => m?.fetchedAt).find(Boolean) || null,
    };
  }, [driverMeta, constructorMeta, raceMetaData, isError, errorMessage]);

  // Premium grid table formatting
  const driverColumns = [
    {
      key: "position",
      label: "#",
      render: (row) => (
        <span className="font-mono font-bold text-[var(--md-on-surface-variant)]">
          {row.position}
        </span>
      ),
    },
    {
      key: "driver",
      label: "Driver",
      render: (row) => {
        const isFav =
          favoriteDrivers.includes(row.enriched?.driver_number) ||
          favoriteTeamObj?.drivers.some((d) => d.name === row.driver);
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <DriverAvatar driver={row.enriched || { full_name: row.driver }} size="sm" variant="circle" />
            <span
              className={`font-display font-semibold truncate ${
                isFav ? "text-[var(--md-primary)] font-bold" : "text-white"
              }`}
            >
              {row.driver}
            </span>
            {isFav && (
              <span className="text-[10px] text-amber-400 font-mono font-bold" title="Favorite Driver">
                ★
              </span>
            )}
            <CountryFlag countryCode={row.enriched?.country_code} size="sm" />
          </div>
        );
      },
    },
    {
      key: "constructor",
      label: "Team",
      render: (row) => (
        <span style={{ color: getTeamColorBorder(row.team_colour), fontFamily: "var(--font-mono)", fontSize: "0.68rem", fontWeight: 600 }}>
          {row.constructor}
        </span>
      ),
    },
    {
      key: "gap",
      label: "Gap",
      align: "text-right",
      render: (row) => (
        <span className="font-mono text-[var(--md-on-surface-variant)]">
          {row.gap === 0 ? "—" : `-${row.gap}`}
        </span>
      ),
    },
    {
      key: "points",
      label: "Pts",
      align: "text-right",
      render: (row) => (
        <span className="font-mono font-bold text-[var(--md-primary)]">
          {row.points}
        </span>
      ),
    },
    {
      key: "wins",
      label: "Wins",
      align: "text-right",
      render: (row) => (
        <span className="font-mono text-white">
          {row.wins}
        </span>
      ),
    },
  ];

  const constructorColumns = [
    {
      key: "position",
      label: "#",
      render: (row) => (
        <span className="font-mono font-bold text-[var(--md-on-surface-variant)]">
          {row.position}
        </span>
      ),
    },
    {
      key: "constructor",
      label: "Constructor",
      render: (row) => {
        const isFav =
          favoriteTeamObj &&
          (row.constructor || "").toLowerCase().includes(favoriteTeamObj.shortName.toLowerCase());
        return (
          <div className="flex items-center gap-2.5">
            <span
              className="w-2 h-2"
              style={{ backgroundColor: getTeamColorBorder(row.team_colour), borderRadius: "1px" }}
            />
            <span
              className={`font-display font-bold ${
                isFav ? "text-[var(--md-primary)] font-black" : "text-white"
              }`}
            >
              {row.constructor}
            </span>
            {isFav && (
              <span className="text-[9px] font-mono font-bold text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded border border-amber-400/20">
                ★ MY TEAM
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "points",
      label: "Pts",
      align: "text-right",
      render: (row) => (
        <span className="font-mono font-bold text-[var(--md-primary)]">
          {row.points}
        </span>
      ),
    },
    {
      key: "wins",
      label: "Wins",
      align: "text-right",
      render: (row) => (
        <span className="font-mono text-white">
          {row.wins}
        </span>
      ),
    },
  ];

  const d1 = useMemo(() => driverRows.find((r) => r.id === h2hDriver1) || driverRows[0], [driverRows, h2hDriver1]);
  const d2 = useMemo(() => driverRows.find((r) => r.id === h2hDriver2) || driverRows[1], [driverRows, h2hDriver2]);

  // Reactive simulated point values
  const simPoints1 = (d1?.points ?? 0) + simAdded1;
  const simPoints2 = (d2?.points ?? 0) + simAdded2;
  const simGap = Math.abs(simPoints1 - simPoints2);

  return (
    <PageShell title={null} subtitle={null}>
      <DataStatusBanner meta={combinedMeta} />

      {/* Redesigned Standings Header */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        flexWrap: "wrap",
        gap: "1.5rem",
        marginBottom: "2rem",
        marginTop: "0.5rem",
      }}>
        <div style={{ flex: "1 1 300px" }}>
          {/* Slanted badge */}
          <div style={{
            display: "inline-flex",
            alignItems: "center",
            background: "rgba(0, 229, 200, 0.08)",
            borderLeft: "3px solid var(--md-primary)",
            padding: "0.25rem 1rem 0.25rem 0.5rem",
            fontFamily: "var(--font-mono)",
            fontSize: "0.6rem",
            fontWeight: 700,
            color: "var(--md-primary)",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            clipPath: "polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%)",
            marginBottom: "0.6rem",
          }}>
            CHAMPIONSHIP STANDINGS {scoreYear}
          </div>

          <h1 style={{
            fontFamily: "var(--font-display)",
            fontSize: "2.25rem",
            fontWeight: 900,
            color: "#fff",
            textTransform: "uppercase",
            lineHeight: 1.1,
            margin: 0,
            letterSpacing: "0.04em",
          }}>
            SEASON STANDINGS
          </h1>

          <p style={{
            fontFamily: "var(--font-body)",
            fontSize: "0.8rem",
            color: "var(--md-on-surface-variant)",
            marginTop: "0.5rem",
            lineHeight: 1.5,
            maxWidth: "520px",
          }}>
            Constructor and Driver championship standings leaderboards, detailed round-by-round progression graphs, and simulated battle station outcomes.
          </p>
        </div>

        {/* Right column standings selector toggle */}
        <ToggleBar activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>

      {isLoading && (
        <div className="cockpit-surface p-8">
          <TireLoader size="lg" message="Loading standings..." />
        </div>
      )}

      {isError && !hasAnyData && (
        <Surface tier="container" className="p-6 text-sm text-[var(--danger)]">{errorMessage}</Surface>
      )}

      {!isLoading && hasAnyData && (
        <div className="space-y-6 md3-content-auto">
          {/* Driver Battle Station Head-to-Head Simulator (Only on Drivers tab) */}
          {activeTab === "drivers" && driverRows.length >= 2 && (
            <section className="cockpit-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-base font-semibold text-white">
                  Head-to-Head Comparison
                </h3>
                <span className="text-xs text-zinc-500">
                  Points simulator
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: "Driver A", driver: d1, setDriver: setH2hDriver1 },
                  { label: "Driver B", driver: d2, setDriver: setH2hDriver2 },
                ].map((slot) => (
                  <div
                    key={slot.label}
                    className="p-4 rounded-xl bg-white/[0.03] space-y-3"
                    style={{ borderLeft: `3px solid ${getTeamColorBorder(slot.driver?.team_colour)}` }}
                  >
                    <label className="block text-xs text-zinc-500">{slot.label}</label>
                    <select
                      value={slot.driver?.id || ""}
                      onChange={(e) => slot.setDriver(e.target.value)}
                      className="w-full h-10 bg-white/[0.05] rounded-lg text-sm font-semibold text-white px-3 cursor-pointer"
                    >
                      {driverRows.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.driver} ({r.constructor})
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>
                        Pts <strong className="font-mono text-white">{slot.driver?.points}</strong>
                      </span>
                      <span>
                        Wins <strong className="font-mono text-white">{slot.driver?.wins}</strong>
                      </span>
                      <span>
                        Pos <strong className="font-mono text-white">P{slot.driver?.position}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Point Finish Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { driver: d1, val: simAdded1, setVal: setSimAdded1 },
                  { driver: d2, val: simAdded2, setVal: setSimAdded2 },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between bg-white/[0.03] px-3.5 py-2.5 rounded-xl"
                  >
                    <span className="text-zinc-300 font-medium">
                      {item.driver?.driver} finish
                    </span>
                    <select
                      className="bg-white/[0.06] text-white px-2.5 py-1.5 rounded-lg font-medium cursor-pointer"
                      value={item.val}
                      onChange={(e) => item.setVal(Number(e.target.value))}
                    >
                      <option value="25">P1 (+25 pts)</option>
                      <option value="18">P2 (+18 pts)</option>
                      <option value="15">P3 (+15 pts)</option>
                      <option value="12">P4 (+12 pts)</option>
                      <option value="10">P5 (+10 pts)</option>
                      <option value="8">P6 (+8 pts)</option>
                      <option value="6">P7 (+6 pts)</option>
                      <option value="4">P8 (+4 pts)</option>
                      <option value="2">P9 (+2 pts)</option>
                      <option value="1">P10 (+1 pts)</option>
                      <option value="0">DNF / P11+ (+0)</option>
                    </select>
                  </div>
                ))}
              </div>

              {/* Simulated Outcome Display */}
              <div className="px-4 py-3 rounded-xl bg-white/[0.04] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-zinc-400">Simulated Forecast</span>
                <div className="flex items-center gap-3 font-mono">
                  <span>
                    <span style={{ color: getTeamColorBorder(d1?.team_colour), fontWeight: 700 }}>
                      {d1?.driver}
                    </span>{" "}
                    <strong className="text-white">{simPoints1} pts</strong>
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>
                    <span style={{ color: getTeamColorBorder(d2?.team_colour), fontWeight: 700 }}>
                      {d2?.driver}
                    </span>{" "}
                    <strong className="text-white">{simPoints2} pts</strong>
                  </span>
                  <span className="text-zinc-600">·</span>
                  <strong className="text-white">Gap: {simGap} pts</strong>
                </div>
              </div>
            </section>
          )}

          {/* Spoiler Protection Overlay */}
          {spoilerMode && !spoilerRevealed ? (
            <Surface tier="container-high" className="p-8 text-center space-y-3 my-2">
              <EyeOff size={24} className="mx-auto text-[var(--md-primary)] opacity-80" />
              <h3 className="font-mono text-xs font-bold text-white uppercase tracking-wider">
                Spoiler Protection Active
              </h3>
              <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] max-w-md mx-auto">
                Championship standings and point rankings are hidden to protect race results.
              </p>
              <button
                onClick={() => setSpoilerRevealed(true)}
                className="mt-2 px-5 py-2.5 rounded-[var(--shape-sm)] bg-[var(--md-primary)] text-black font-mono font-bold text-xs uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all shadow-md cursor-pointer"
              >
                Reveal Standings
              </button>
            </Surface>
          ) : (
            <>
              {/* Standings Table */}
              <DataTable
                columns={activeTab === "drivers" ? driverColumns : constructorColumns}
                rows={activeTab === "drivers" ? driverRows : constructorRows}
                getRowKey={(row) => row.id}
              />

              {/* Season Progression Chart */}
              <ProgressionChart
                title={activeTab === "drivers" ? "Drivers Championship Progression" : "Constructors Championship Progression"}
                rounds={rounds}
                series={activeTab === "drivers" ? driverSeries : teamSeries}
                collapsible
              />

              {/* Teammate Head-to-Head Points & Wins Split */}
              {driverRows.length > 0 && (
                <section className="cockpit-surface p-5 sm:p-6 space-y-4">
                  <div>
                    <span className="text-xs text-zinc-500 block">Internal Battles</span>
                    <h3 className="text-base font-semibold text-white">
                      Teammate Head-to-Head
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {Object.entries(
                      driverRows.reduce((acc, row) => {
                        const key = row.team || "Other";
                        if (!acc[key]) acc[key] = [];
                        acc[key].push(row);
                        return acc;
                      }, {})
                    )
                      .filter(([, pair]) => pair.length >= 2)
                      .map(([teamName, pair]) => {
                        const [a, b] = pair;
                        const ptsA = Number(a.points) || 0;
                        const ptsB = Number(b.points) || 0;
                        const total = ptsA + ptsB || 1;
                        const pctA = Math.round((ptsA / total) * 100);
                        const color = getTeamColorBorder(a.team_colour);
                        return (
                          <div
                            key={teamName}
                            className="p-3.5 rounded-xl bg-white/[0.03] space-y-2.5"
                            style={{ borderLeft: `3px solid ${color}` }}
                          >
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span className="font-medium">{teamName}</span>
                              <span className="font-mono">{ptsA + ptsB} pts</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-white">
                                {a.driver}{" "}
                                <span className="font-mono text-xs text-zinc-400">({ptsA})</span>
                              </span>
                              <span className="font-semibold text-white">
                                <span className="font-mono text-xs text-zinc-400">({ptsB})</span>{" "}
                                {b.driver}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden flex">
                              <div
                                className="h-full transition-all"
                                style={{ width: `${pctA}%`, backgroundColor: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </PageShell>
  );
};

export default ScoreCardPage;
