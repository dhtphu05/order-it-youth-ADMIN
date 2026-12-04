import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminStatistics } from "./admin-statistics";

type StatisticsData = {
  overview: {
    totalRevenue: number;
    totalOrders: number;
    fulfilledOrders: number;
    successRate: number;
  };
  revenueByDay: { date: string; revenue: number; orders: number }[];
  teamBreakdown: { team: string; revenue: number; orders: number }[];
  statusBreakdown: { status: string; label: string; orders: number }[];
};
const mocks = vi.hoisted(() => ({
  useAdminStats: vi.fn(),
  getRangeDates: vi.fn(),
  useAdminOrdersList: vi.fn(),
}));
const query = {
  data: undefined as StatisticsData | undefined,
  isError: false,
  isLoading: false,
  isFetching: false,
  refetch: vi.fn(),
};
vi.mock("@/src/lib/hooks/useAdminStats", () => mocks);
vi.mock("@/src/lib/hooks/useAdminOrders", () => ({
  useAdminOrdersList: mocks.useAdminOrdersList,
}));

// The chart adapter presents ticks and hover tooltips in the DOM so their
// units/labels can be checked without depending on layout measurements in jsdom.
vi.mock("recharts", async () => {
  const React = await import("react");
  type Row = Record<string, string | number>;
  type ChildProps = {
    data?: Row[];
    dataKey?: string;
    name?: string;
    nameKey?: string;
  };
  const ChartContext = React.createContext({
    rows: [] as Row[],
    valueKey: "revenue",
    labelKey: "date",
    hovered: false,
  });
  function Chart({
    data,
    children,
    kind,
  }: {
    data?: Row[];
    children?: React.ReactNode;
    kind: string;
  }) {
    const [hovered, setHovered] = React.useState(false);
    const elements = React.Children.toArray(children).filter(
      React.isValidElement<ChildProps>,
    );
    const series = elements.find(
      (child) => child.props.name || child.props.data,
    );
    const rows = data ?? series?.props.data ?? [];
    return (
      <ChartContext.Provider
        value={{
          rows,
          valueKey: series?.props.dataKey ?? "revenue",
          labelKey: series?.props.nameKey ?? "date",
          hovered,
        }}
      >
        <div
          role="img"
          aria-label={`Biểu đồ ${kind}`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          {React.Children.map(children, (child) =>
            React.isValidElement(child) && child.type === "defs" ? (
              <svg aria-hidden="true">{child}</svg>
            ) : (
              child
            ),
          )}
        </div>
      </ChartContext.Provider>
    );
  }
  function XAxis({
    dataKey,
    tickFormatter,
  }: {
    dataKey: string;
    tickFormatter?: (value: string) => string;
  }) {
    const { rows } = React.useContext(ChartContext);
    return (
      <span>
        {rows.map((row, index) => (
          <span key={index}>
            {tickFormatter
              ? tickFormatter(String(row[dataKey]))
              : row[dataKey]}{" "}
          </span>
        ))}
      </span>
    );
  }
  function YAxis({
    tickFormatter,
  }: {
    tickFormatter?: (value: number) => string;
  }) {
    const { rows, valueKey } = React.useContext(ChartContext);
    return (
      <span>
        {tickFormatter &&
          rows.map((row, index) => (
            <span key={index}>{tickFormatter(Number(row[valueKey]))} </span>
          ))}
      </span>
    );
  }
  function Tooltip({
    formatter,
    labelFormatter,
  }: {
    formatter?: (value: number) => string;
    labelFormatter?: (label: string) => string;
  }) {
    const { rows, valueKey, labelKey, hovered } =
      React.useContext(ChartContext);
    const row = rows[0];
    if (!hovered || !row) return null;
    return (
      <div role="tooltip">
        {labelFormatter ? labelFormatter(String(row[labelKey])) : row[labelKey]}{" "}
        · {formatter ? formatter(Number(row[valueKey])) : row[valueKey]}
      </div>
    );
  }
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    AreaChart: (props: { data?: Row[]; children?: React.ReactNode }) => (
      <Chart {...props} kind="miền" />
    ),
    Area: () => null,
    LineChart: (props: { data?: Row[]; children?: React.ReactNode }) => (
      <Chart {...props} kind="đường" />
    ),
    BarChart: (props: { data?: Row[]; children?: React.ReactNode }) => (
      <Chart {...props} kind="cột" />
    ),
    PieChart: (props: { children?: React.ReactNode }) => (
      <Chart {...props} kind="tròn" />
    ),
    Pie: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Line: () => null,
    Bar: () => null,
    Cell: () => null,
    CartesianGrid: () => null,
    XAxis,
    YAxis,
    Tooltip,
  };
});

const populated: StatisticsData = {
  overview: {
    totalRevenue: 2530500,
    totalOrders: 10,
    fulfilledOrders: 4,
    successRate: 40,
  },
  revenueByDay: [
    { date: "2026-12-01", revenue: 2500000, orders: 5 },
    { date: "2026-12-02", revenue: 30000, orders: 3 },
    { date: "2026-12-03", revenue: 500, orders: 2 },
  ],
  teamBreakdown: Array.from({ length: 8 }, (_, index) => ({
    team: `Đội ${index + 1}`,
    revenue: 2500000 - index * 300000,
    orders: 2,
  })),
  statusBreakdown: [
    { status: "CREATED", label: "Mới tạo", orders: 2 },
    { status: "PAID", label: "Đã thanh toán", orders: 1 },
    { status: "FULFILLING", label: "Đang xử lý", orders: 2 },
    { status: "DELIVERY_FAILED", label: "Giao thất bại", orders: 1 },
    { status: "FULFILLED", label: "Hoàn tất", orders: 4 },
    { status: "CANCELLED", label: "Đã hủy", orders: 0 },
  ],
};

beforeEach(() => {
  Object.assign(query, {
    data: undefined,
    isError: false,
    isLoading: false,
    isFetching: false,
  });
  query.refetch.mockClear();
  mocks.useAdminStats.mockReturnValue(query);
  mocks.useAdminOrdersList.mockReturnValue({
    data: { data: [], total: 0, page: 1, limit: 6 },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mocks.getRangeDates.mockImplementation((range: string) => ({
    from: range === "30d" ? "2026-11-04T00:00:00" : "2026-11-27T00:00:00",
    to: "2026-12-03T23:59:59",
  }));
});

function section(title: string) {
  const element = screen
    .getByRole("heading", { name: title })
    .closest("section");
  if (!element) throw new Error(`Missing chart section: ${title}`);
  return within(element);
}

describe("admin statistics", () => {
  it("presents the overview, compact period selection and order creation before analytics", () => {
    query.data = populated;
    render(<AdminStatistics />);
    expect(
      screen.getByRole("heading", { name: "Tổng quan chiến dịch" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "7 ngày" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "30 ngày" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("link", { name: "Tạo đơn hàng" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.getByRole("heading", { name: "Đơn hàng gần đây" }),
    ).toBeVisible();
    expect(mocks.useAdminOrdersList).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 6 }),
    );
  });

  it("shows accessible status progress and combines new and paid orders waiting for processing", () => {
    query.data = populated;
    render(<AdminStatistics />);
    expect(
      screen.getByRole("progressbar", { name: "Hoàn tất" }),
    ).toHaveAttribute("aria-valuenow", "40");
    expect(
      screen.getByRole("progressbar", { name: "Chờ xử lý" }),
    ).toHaveAttribute("aria-valuenow", "30");
    expect(
      section("Trạng thái đơn hàng").getByText("Chờ xử lý").closest("li"),
    ).toHaveTextContent("3 đơn (30%)");
    expect(
      section("Trạng thái đơn hàng").queryByRole("img"),
    ).not.toBeInTheDocument();
  });
  it("shows a retryable failure without zero metrics or empty charts", () => {
    query.isError = true;
    render(<AdminStatistics />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Không thể tải thống kê",
    );
    expect(screen.queryByText("0 đ")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Chưa có dữ liệu trong khoảng thời gian này."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(query.refetch).toHaveBeenCalledOnce();
  });

  it("announces loading before any metric is available", () => {
    query.isLoading = true;
    query.isFetching = true;
    render(<AdminStatistics />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải thống kê");
    expect(screen.queryByText("Tổng số đơn")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeDisabled();
  });

  it("shows paid revenue, completion rate, and readable status counts", () => {
    query.data = populated;
    render(<AdminStatistics />);
    expect(screen.getByText("2.530.500 đ")).toBeInTheDocument();
    expect(screen.getByText("40,0%")).toBeInTheDocument();
    const legend = section("Trạng thái đơn hàng");
    expect(legend.getByText("Hoàn tất").closest("li")).toHaveTextContent(
      "4 đơn (40%)",
    );
    expect(legend.getByText("Đã hủy").closest("li")).toHaveTextContent(
      "0 đơn (0%)",
    );
    expect(
      section("Doanh thu theo đội").getByText("Đội 6"),
    ).toBeInTheDocument();
    expect(
      section("Doanh thu theo đội").queryByText("Đội 7"),
    ).not.toBeInTheDocument();
  });

  it("labels revenue axes and hover details with money and dates, and order charts with counts", () => {
    query.data = populated;
    render(<AdminStatistics />);
    const dailyRevenue = section("Doanh thu 7 ngày");
    expect(dailyRevenue.getByText("2.5tr")).toBeInTheDocument();
    expect(dailyRevenue.getByText("30k")).toBeInTheDocument();
    expect(dailyRevenue.getByText("500")).toBeInTheDocument();
    fireEvent.mouseEnter(dailyRevenue.getByRole("img"));
    expect(dailyRevenue.getByRole("tooltip")).toHaveTextContent(
      "01/12/2026 · 2.500.000 đ",
    );
    const teamRevenue = section("Doanh thu theo đội");
    fireEvent.mouseEnter(teamRevenue.getByRole("img"));
    expect(teamRevenue.getByRole("tooltip")).toHaveTextContent("2.500.000 đ");
    const orders = section("Số đơn theo ngày");
    fireEvent.mouseEnter(orders.getByRole("img"));
    expect(orders.getByRole("tooltip")).toHaveTextContent("01/12/2026 · 5");
    expect(
      section("Trạng thái đơn hàng").getByRole("progressbar", {
        name: "Chờ xử lý",
      }),
    ).toHaveAttribute("aria-valuetext", "3 đơn (30%)");
  });

  it("distinguishes a successful empty period from a request failure", () => {
    query.data = {
      overview: {
        totalRevenue: 0,
        totalOrders: 0,
        fulfilledOrders: 0,
        successRate: 0,
      },
      revenueByDay: [],
      teamBreakdown: [],
      statusBreakdown: [],
    };
    render(<AdminStatistics />);
    expect(screen.getByText("0 đ")).toBeInTheDocument();
    expect(screen.getByText("0,0%")).toBeInTheDocument();
    expect(
      screen.getAllByText("Chưa có dữ liệu trong khoảng thời gian này."),
    ).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps confirmed metrics visible while refreshing and prevents duplicate refresh", () => {
    query.data = populated;
    const { rerender } = render(<AdminStatistics />);
    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    expect(query.refetch).toHaveBeenCalledOnce();
    query.isFetching = true;
    rerender(<AdminStatistics />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Đang cập nhật dữ liệu",
    );
    expect(screen.getByText("2.530.500 đ")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    expect(query.refetch).toHaveBeenCalledOnce();
  });

  it("passes a custom date range to the query and resets to the selected quick range", () => {
    render(<AdminStatistics />);
    expect(screen.queryByLabelText("Từ ngày")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Khoảng ngày tùy chọn" }),
    );
    fireEvent.change(screen.getByLabelText("Từ ngày"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Đến ngày"), {
      target: { value: "2026-12-02" },
    });
    const [params, enabled] = mocks.useAdminStats.mock.lastCall!;
    expect(params.from).toMatch(/^2026-12-01T00:00:00/);
    expect(params.to).toMatch(/^2026-12-02T23:59:59/);
    expect(enabled).toBe(true);
    expect(screen.getByRole("button", { name: "7 ngày" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    expect(screen.getByLabelText("Từ ngày")).toHaveValue("2026-11-27");
    expect(screen.getByLabelText("Đến ngày")).toHaveValue("2026-12-03");
    expect(screen.getByRole("button", { name: "7 ngày" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "30 ngày" }));
    expect(screen.queryByLabelText("Từ ngày")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Khoảng ngày tùy chọn" }),
    );
    expect(screen.getByLabelText("Từ ngày")).toHaveValue("2026-11-04");
    expect(screen.getByRole("button", { name: "30 ngày" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("blocks invalid ranges until a quick range is selected", () => {
    query.data = populated;
    render(<AdminStatistics />);
    fireEvent.click(
      screen.getByRole("button", { name: "Khoảng ngày tùy chọn" }),
    );
    fireEvent.change(screen.getByLabelText("Từ ngày"), {
      target: { value: "2026-12-04" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.",
    );
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeDisabled();
    expect(screen.queryByText("2.530.500 đ")).not.toBeInTheDocument();
    expect(mocks.useAdminStats.mock.lastCall?.[1]).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "7 ngày" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Khoảng ngày tùy chọn" }),
    );
    expect(screen.getByLabelText("Từ ngày")).toHaveValue("2026-11-27");
  });
});
