import {
  calendarEventFormSchema,
  categoryFormSchema,
  projectFormSchema,
  reminderFormSchema,
  tagFormSchema,
  taskFormSchema,
} from "@lifeos/schemas";
import { describe, expect, it } from "vitest";

describe("Phase 2 productivity Zod schemas", () => {
  it("validates tasks, projects, categories, and tags", () => {
    expect(taskFormSchema.safeParse({ title: "Ship Phase 2", priority: "high" }).success).toBe(true);
    expect(taskFormSchema.safeParse({ title: "   " }).success).toBe(false);

    expect(projectFormSchema.safeParse({ name: "Q4 Launch", color: "#632D40" }).success).toBe(true);
    expect(projectFormSchema.safeParse({ name: "Bad Color", color: "burgundy" }).success).toBe(false);

    expect(categoryFormSchema.safeParse({ name: "Work", color: "#632D40" }).success).toBe(true);
    expect(tagFormSchema.safeParse({ name: "Focus", color: "#D5B995" }).success).toBe(true);
  });

  it("validates calendar events and reminders", () => {
    expect(
      calendarEventFormSchema.safeParse({
        title: "Design Critique",
        start_at: "2026-12-03T10:00:00Z",
        end_at: "2026-12-03T11:00:00Z",
      }).success,
    ).toBe(true);

    expect(
      reminderFormSchema.safeParse({
        title: "Review deliverables",
        remind_at: "2026-12-03T09:00:00Z",
      }).success,
    ).toBe(true);
  });
});
