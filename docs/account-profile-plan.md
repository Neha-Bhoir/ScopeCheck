# Account and profile update plan

1. Move the notification bell to the workspace content header, aligned right. On mobile keep it in the top-right area with an appropriately sized tap target and a responsive notification panel.
2. Collect first name, last name, email and password at signup. Validate input on the server and store profile fields in the existing private account record. Retain the existing salted password hash and signed HTTP-only session cookie. Existing accounts without names may complete their profile after sign-in.
3. Replace the sidebar email and separate sign-out control with an account menu showing the user's initials and name. Provide Profile, Settings and Sign out actions. Keep the demo profile separate.
4. Add an editable profile page for first name, last name, optional job title, company and About me. Show the registered email as read-only. Save changes through the authenticated server route and display success or validation feedback.
5. Add a permanent account deletion section with a clear irreversible-action warning, current password confirmation and a final Delete account button. Delete the account and AI trial data on the server, invalidate account sessions, and clear the current browser's account-scoped projects and notifications. Explain that copies on other devices and previously downloaded exports must be removed there.
6. Cover name validation, legacy profile compatibility, authenticated updates, session invalidation after deletion, and scoped local storage cleanup in Vitest. Verify the responsive account menu and notification placement before release.

## Implementation status

The notification position, signup fields, account menu and password-confirmed deletion are implemented. Account deletion also signals other open browser tabs. The profile and settings have since been consolidated into one Account settings page. The account menu has Settings and Sign out actions. Password changes require the current password and rotate sessions. Email recovery is covered in [the password reset plan](password-reset-plan.md). The release checks cover local and mocked PostgreSQL account operations. Live deployment and mobile browser verification remain pending.
