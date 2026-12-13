import { countUnread, notificationKey } from "../src/lib/notificationState";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const order = (id: string, stage: "unpaid" | "preparing" | "shipping" | "completed", deliveryStatus: string | null = null) => ({
  id,
  stage,
  deliveryStatus,
});

describe("notificationKey", () => {
  it("changes when the stage or courier status changes", () => {
    const a = notificationKey(order("Q-1", "shipping", "Ditugaskan"));
    const b = notificationKey(order("Q-1", "shipping", "Dalam Perjalanan"));
    const c = notificationKey(order("Q-1", "completed", "Dalam Perjalanan"));
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it("treats a missing courier status as empty", () => {
    expect(notificationKey(order("Q-1", "unpaid"))).toBe("Q-1|unpaid|");
  });
});

describe("countUnread", () => {
  const list = [order("Q-1", "unpaid"), order("Q-2", "preparing"), order("Q-3", "shipping", "Pending")];

  it("counts everything when nothing was seen or dismissed", () => {
    expect(countUnread(list, [], [])).toBe(3);
  });

  it("skips seen and dismissed entries", () => {
    expect(countUnread(list, [notificationKey(list[0])], [notificationKey(list[1])])).toBe(1);
  });

  it("counts a status change as new even if the old state was seen", () => {
    const seen = [notificationKey(order("Q-3", "shipping", "Pending"))];
    expect(countUnread([order("Q-3", "shipping", "Ditugaskan")], [], seen)).toBe(1);
  });
});
