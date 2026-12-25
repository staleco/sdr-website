import {
  BarPlot,
  ChartLegend,
  QuotaDial,
  RangeSelector,
  useMediaQuery,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { type Range, ranges, series } from "../usage/model";
import styles from "./Overview.module.css";
import type { OverviewProps } from "./snapshot";

const options = ranges.map((value) => ({ label: value, value }));

export function Quota({ snapshot }: OverviewProps) {
  const surfaces = snapshot?.surfaces;
  return (
    <section className={styles.quota}>
      <div className={styles.title}>
        <h2>
          <Link to="/usage">Quota &amp; Surface</Link>
        </h2>
        Today
      </div>
      {snapshot && surfaces ? (
        <>
          <QuotaDial
            label="Quota used"
            value={snapshot.quota.used}
            max={snapshot.quota.limit}
            breakdown={{ mint: surfaces.CLI, pink: surfaces.MCP, gold: surfaces.HTTP }}
          />
          <ChartLegend
            items={series.map((item) => ({ ...item, value: `${surfaces[item.label]}%` }))}
          />
        </>
      ) : (
        <p className={styles.unavailable}>Daily limits and usage by surface are unavailable.</p>
      )}
    </section>
  );
}

export function Volume({
  snapshot,
  range: controlledRange,
  onRangeChange,
}: OverviewProps & { range?: Range; onRangeChange?: (range: Range) => void }) {
  const [internalRange, setInternalRange] = useState<Range>("30D");
  const range = controlledRange ?? internalRange;
  const setRange = onRangeChange ?? setInternalRange;
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const volume = snapshot?.volume[range];
  return (
    <section id="usage" className={styles.volume} tabIndex={-1}>
      <div className={styles.title}>
        <h2>
          <Link to="/usage">Request Volume</Link>
        </h2>
        <RangeSelector
          label="Request volume range"
          options={options}
          value={range}
          onChange={setRange}
          disabled={!volume}
        />
      </div>
      {volume ? (
        <BarPlot
          indexed
          label={`Requests by surface · ${range}`}
          series={series}
          points={mobile ? volume.compact : volume.points}
          maximum={volume.maximum}
          empty={
            snapshot?.requests
              ? "No requests in this range."
              : `Traffic appears after your first ${mobile ? "" : "authenticated "}request.`
          }
        />
      ) : (
        <p className={styles.unavailable}>Request history is unavailable.</p>
      )}
    </section>
  );
}
