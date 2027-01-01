# v1.0 release checklist
1. Push the branch. In GitHub → Actions, both CI jobs (check, rules) must pass.
2. Deploy rules to a TEST Firebase project and point the Vercel preview at it.
3. In the preview: add, edit, delete an activity; add a custom-category expense; edit an old transaction and check the balance.
4. Check Home, Reports (all four periods), Trends, Excel and PDF export on your phone.
5. Go offline, record an activity, reconnect, and confirm it appears once.
6. Export your data, then merge into main and deploy rules to the live project.
