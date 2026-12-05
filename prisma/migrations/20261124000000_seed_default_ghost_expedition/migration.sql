-- Make VS ORG visible on a fresh Bayshore deployment. The event is active
-- for one year from migration time and can be edited in GhostExpeditionEvent
-- to set the operator's exact schedule/country.
INSERT INTO "GhostExpeditionEvent" ("ghostExpeditionId", "startAt", "endAt", "aftereventEndAt", "opponentCountry")
VALUES (
  1,
  FLOOR(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP))::INTEGER - 86400,
  FLOOR(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP))::INTEGER + 31536000,
  FLOOR(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP))::INTEGER + 31536000,
  'JPN'
)
ON CONFLICT ("ghostExpeditionId") DO NOTHING;
