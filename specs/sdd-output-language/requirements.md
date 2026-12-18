# SDD Output Language Requirements

- **R1:** WHEN the interactive SDD installer configures a repository, the system SHALL offer English and Spanish as output language options.
- **R2:** WHILE the repository has no saved output language, the system SHALL use English as the default output language.
- **R3:** WHEN installation applies a language selection, the system SHALL persist the selected language in the target repository for subsequent SDD sessions.
- **R4:** WHEN the installer adds agent platforms to a configured repository, the system SHALL retain the repository's saved output language.
- **R5:** WHEN the SDD workflow uses Spanish, the system SHALL explicitly direct every installed SDD agent to author workflow prose in Spanish.
- **R6:** WHEN project validation checks an SDD feature declared in Spanish, the system SHALL validate the spec against Spanish EARS and the existing structural and traceability rules.
- **R7:** WHEN project validation checks an SDD feature without an explicit language, the system SHALL validate that feature under the existing English spec rules.
- **R8:** IF a saved workflow language or a feature language is invalid, THEN the system SHALL report the invalid setting with its file location.
- **R9:** WHEN the interactive installer previews or cancels an installation, the system SHALL leave the saved output language on disk untouched.
- **R10:** WHEN the SDD installer merges a language selection into an existing harness, the system SHALL preserve existing specifications, progress history, and unrelated client settings.
