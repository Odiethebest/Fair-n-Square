import type { EventRole } from "@/domain/event-access";
import type { EventStatus } from "@/domain/rubric";

export const STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Draft",
  JUDGING: "Judging",
  CLOSED: "Closed",
  RELEASED: "Released",
};

export const ROLE_LABELS: Record<EventRole, string> = {
  ORGANIZER: "Organizer",
  JUDGE: "Judge",
  TEAM: "Team",
};
