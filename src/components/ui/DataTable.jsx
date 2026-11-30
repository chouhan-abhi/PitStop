import React from "react";

import { getTeamColorBorder } from "../../common/utils/colors";

const DataTable = ({
  columns = [],
  rows = [],
  getRowKey,
  emptyMessage = "No data available",
  className = "",
}) => {
  if (!rows.length) {
    return (
      <div
        className="p-10 text-center text-xs text-zinc-400 rounded-2xl"
        style={{ background: "var(--ui-surface)" }}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      className={`overflow-x-auto rounded-2xl ${className}`}
      style={{ background: "var(--ui-surface)" }}
    >
      <table className="data-grid">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={col.align || ""}
                style={{ textAlign: col.align === "text-right" ? "right" : "left" }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const key = getRowKey ? getRowKey(row, idx) : row.id || idx;
            const teamColor = row.team_colour || row.teamColor;

            return (
              <tr key={key}>
                {columns.map((col, colIdx) => (
                  <td
                    key={col.key}
                    style={{
                      textAlign: col.align === "text-right" ? "right" : "left",
                      ...(colIdx === 0 && teamColor
                        ? {
                            borderLeft: `3px solid ${getTeamColorBorder(teamColor)}`,
                            paddingLeft: "0.875rem",
                          }
                        : {}),
                    }}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default DataTable;
