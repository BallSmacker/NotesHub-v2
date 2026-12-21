# NotesHub V2 — Content Management Log

## 1. Purpose

This document records the organization, management, and publication of academic resources in NotesHub V2.

It will help maintain consistent academic content as semesters, subjects, sections, and resources are added.

## 2. Academic Content Hierarchy

NotesHub V2 uses a dynamic hierarchy:

`Semester → Subject → Section → Resource`

- **Semester:** Represents an academic semester.
- **Subject:** Represents a subject belonging to a semester.
- **Section:** Groups resources within a subject.
- **Resource:** Represents an academic item, such as a notes PDF, question paper, or practical document.

The hierarchy must be managed through database records rather than hardcoded frontend lists.

## 3. Supported Content Types

The following are proposed resource categories. The final list can be adjusted to match the college curriculum.

- Lecture notes
- Question papers
- Practical files
- Assignments
- Reference materials
- Other academic PDFs

These are planned content categories, not a claim that resources of each type have already been uploaded.

## 4. Resource Metadata

Resource records should have appropriate metadata, including:

- Resource title
- Associated section
- Description, where useful
- File location or storage key
- Resource type or category, where supported by the schema
- Uploader information
- Creation and update timestamps, as supported by the database schema

The exact metadata fields must match the implemented database schema. Do not assume a field exists merely because it is listed as a desired content attribute.

## 5. Content Publication Workflow

Proposed workflow:

1. Confirm the correct semester.
2. Select or create the appropriate subject.
3. Select or create the appropriate section.
4. Verify the resource title and category.
5. Validate the PDF file and its size.
6. Upload the file to controlled backend storage.
7. Verify the stored file and associated metadata.
8. Confirm that the resource is available through the authorized API.
9. Test the resource from the student-facing interface.

The upload and publication workflow is not yet implemented.

## 6. Content Quality Checklist

Before publishing a resource:

- [ ] Confirm the resource belongs to the correct semester.
- [ ] Confirm the subject and section.
- [ ] Use a clear, descriptive title.
- [ ] Check that the PDF opens correctly.
- [ ] Check that the file is readable and complete.
- [ ] Avoid duplicate uploads.
- [ ] Confirm that the resource metadata is accurate.
- [ ] Confirm that access permissions work correctly.
- [ ] Check that the file does not contain unintended personal information.

## 7. File Naming Convention

Recommended naming pattern:

`semester_subject_resource-type_description.pdf`

Example:

`sem3_computer-networks_notes_unit-1.pdf`

Use lowercase letters, hyphens or underscores, and descriptive names. Treat this as a human-readable naming convention; the backend should generate safe storage filenames rather than trusting uploaded filenames.

## 8. Seed Data Status

**Status:** Intentionally postponed.

No seed resources should be assumed to exist until they have actually been added and verified.

When seed data is introduced, record:

- Date added
- Semester and subject
- Resource categories represented
- Number of resources added
- Validation performed
- Any known limitations

## 9. Content Change Log

Record significant content-management changes below.

| Date | Change | Status | Notes |
|---|---|---|---|
| TBD | Initial academic content setup | Pending | Seed data intentionally postponed |

Replace `TBD` with the actual date when a change is completed. Do not record planned work as completed.

## 10. Future Improvements

Potential future work:

- Admin resource upload and editing interface
- Duplicate-resource detection
- PDF validation and file-size enforcement
- Resource search and filtering
- Resource preview
- Download tracking
- Content versioning or replacement history
- Audit records for administrative content changes

These improvements remain planned until implemented and tested.

## Milestone — Phases 6–8 (status: implemented and integration-tested; frontend not yet connected)

- The backend now serves the academic hierarchy, search, private PDF delivery, bookmarks, reading history and an opt-out leaderboard.
- Honest framing: backend only. The React UI is still the Vite starter and nothing is deployed yet.
- Talking points: private files behind auth instead of a public folder; capping reading-time claims with server-measured time so the leaderboard can't be trivially gamed; refusing cascading deletes so files can't be orphaned.

## Milestone — Phase 9 (notifications)

Status: in-app notifications implemented and tested; browser push is storage-only (sending is deferred to deployment). Keep this distinction when posting about it.
