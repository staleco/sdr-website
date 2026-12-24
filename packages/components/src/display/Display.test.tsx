import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { BarPlot, CapacityBar, DataTable, QuotaDial } from "../index";

afterEach(cleanup);

it("exposes totals and breakdowns without relying on plot colors and excludes missing measurements", () => {
  const series = [
    { label: "Read", tone: "mint" },
    { label: "Write", tone: "pink" },
  ] as const;
  const points = [
    { label: "Mon", values: { Read: 5, Write: 3 } },
    { label: "Tue", values: { Read: 7, Write: Number.NaN } },
  ];
  const { rerender } = render(<BarPlot label="Requests" series={series} points={points} />);
  expect(screen.getByRole("img", { name: "Mon: 8. Read: 5, Write: 3" })).toHaveTextContent(
    "Peak 8",
  );
  expect(screen.getByRole("img", { name: "Tue: 7. Read: 7, Write: 0" })).toBeInTheDocument();
  rerender(<BarPlot label="Requests" series={series} points={[]} />);
  expect(screen.getByText("No activity")).toBeInTheDocument();
});

it("bounds meters and handles a zero quota without dividing by zero", () => {
  render(
    <>
      <CapacityBar label="Used" value={12} max={10} slots />
      <QuotaDial label="Quota" value={0} max={0} />
    </>,
  );
  expect(screen.getByRole("meter", { name: "Used" })).toHaveAttribute("aria-valuenow", "10");
  expect(screen.getByRole("img", { name: "Quota: 0 / 0 (0%)" })).toBeInTheDocument();
});

it("retains column and row header semantics and exposes a result-free table", () => {
  const columns = [
    { id: "item", label: "Item", render: (row: string) => row },
    { id: "count", label: "Count", render: () => 0 },
  ];
  const props = { caption: "Results", columns, rowKey: (row: string) => row };
  const { rerender } = render(<DataTable {...props} rows={["Example"]} />);
  expect(screen.getByRole("table", { name: "Results" })).toBeInTheDocument();
  expect(screen.getByRole("rowheader", { name: "Example" })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "Count" })).toBeInTheDocument();
  rerender(<DataTable {...props} rows={[]} />);
  expect(screen.getByRole("cell", { name: "No results" })).toHaveAttribute("colspan", "2");
});

it("places a full-width detail immediately after its row and removes it on collapse", () => {
  const props = {
    caption: "Records",
    rows: ["First", "Second"],
    rowKey: (row: string) => row,
    columns: [
      { id: "name", label: "Name", render: (row: string) => row },
      { id: "value", label: "Value", render: () => 1 },
    ],
  };
  const { rerender } = render(
    <DataTable {...props} renderDetail={(row) => row === "First" && "Selected record"} />,
  );
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(4);
  expect(rows[1]).toHaveTextContent("First");
  expect(rows[2]).toHaveTextContent("Selected record");
  expect(rows[3]).toHaveTextContent("Second");
  expect(screen.getByRole("cell", { name: "Selected record" })).toHaveAttribute("colspan", "2");
  rerender(<DataTable {...props} />);
  expect(screen.getAllByRole("row")).toHaveLength(3);
  expect(screen.queryByText("Selected record")).toBeNull();
});
