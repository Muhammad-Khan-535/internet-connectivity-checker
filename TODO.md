# TODO - Email alert custom recipient/message

- [ ] Add DB support for custom alert message (and optionally recipient override if needed)
- [ ] Update backend to store/retrieve custom message and include it in disconnection email body
- [ ] Update frontend Email Alert Settings UI with “Custom message” textarea
- [ ] Wire frontend save/load to backend via existing `/api/email-config`
- [ ] Update backend test-email endpoint to include custom message
- [ ] Quick manual test: configure email + message, disconnect for >5 minutes, verify email content
