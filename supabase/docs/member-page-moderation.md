# Member page banner moderation

When both member-page migrations are applied, new banners publish immediately after submission. Members do not need admin approval to edit their profile or change their banner. Only signed-in adults who are not blocked can view the banner. Uploads are capped at 300 KiB, with server-side JPEG validation and metadata removal. Members can report an image privately; moderators can hide that banner and restore it if appropriate. No report notifications are sent by email.

## Review in the Supabase dashboard

Open **Table Editor → member_banner_reports** to see private reports, or list them in **SQL Editor**:

```sql
select profile_id, banner_id, reason, created_at
from public.member_banner_reports
order by created_at desc;
```

A report identifies the specific version it refers to. The app stores only one banner file per member. If a banner is replaced or removed, the report remains but the old image file is no longer available.

To inspect a current version privately, export the base64 below, decode it to a local JPEG, and use a trusted local image viewer. Do not paste this data into an online decoder, share it, or open it as HTML. Discard the temporary local copy after review.

```sql
select replace(encode(jpeg, 'base64'), chr(10), '') as jpeg_base64
from public.member_page_banners
where profile_id = '<PROFILE UUID>' and banner_id = '<BANNER UUID>';
```

Hide only the reviewed version. An empty result means the banner changed, was removed, or was already hidden.

```sql
update public.member_page_banners
set status = 'hidden'
where profile_id = '<PROFILE UUID>' and banner_id = '<BANNER UUID>' and status = 'approved'
returning profile_id, banner_id, status;
```

To restore the same version, swap the statuses in the query above. A hidden version remains private, and the same encoded image cannot be republished over that hidden version. Members may choose a different image for their banner. Ordinary member accounts have no direct table access to images or reports and cannot perform moderation actions. Earlier unpublished banners are not made visible automatically.

## Owner moderation in Garden Feed

After applying the owner moderation migration, a project administrator can grant an existing, verified account access by inserting its Auth UUID into `garden_admin.owners` in SQL Editor. Verify the account with the owner first. Do not provision via a display name or editable user metadata, and don't add personal emails or UUIDs to the repository. Removing that row revokes access to every moderation operation.

The **Moderation** panel in Garden Feed lists reported banners, general content reports, and suggestions. It does not require member edits to be approved. Banner review opens the exact version identified by the report. Hiding or restoring updates only that version and records the action in `garden_admin.banner_actions`. Replaced images cannot be reviewed or changed from older reports. After `20261231190000_store_release_safety.sql`, the owner can remove a reported post or comment, or mark a report reviewed. To suspend a member, disable that user in **Authentication → Users**. The panel does not send email.
