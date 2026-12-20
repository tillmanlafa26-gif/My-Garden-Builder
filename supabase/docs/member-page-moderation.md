# Member page banner review

Custom banner uploads start as `pending`. The signed-in owner can preview them; other adults receive only `approved` banners, and blocked accounts cannot read each other's page. Preset banners do not go through review. Uploads are capped at 300 KiB; the server checks the JPEG frame and strips metadata before retaining it. Use the app's image export/compression flow instead of submitting a file to SQL manually.

## Review in the Supabase dashboard

Open **SQL Editor** on the correct project and list pending submissions:

```sql
select profile_id, banner_id, updated_at, octet_length(jpeg) as bytes
from public.member_page_banners
where status = 'pending'
order by updated_at;
```

Copy the exact version ID for the image you are reviewing. To inspect it privately, export the base64 below, decode it to a local JPEG, and open it using a trusted local image viewer. Do not paste this data into an online decoder, share it, or open it as HTML. Discard the temporary local copy once reviewed.

```sql
select replace(encode(jpeg, 'base64'), chr(10), '') as jpeg_base64
from public.member_page_banners
where profile_id = '<PROFILE UUID>' and banner_id = '<BANNER UUID>';
```

Set the status only for the version you inspected. If nothing is returned, recheck the queue: the member may have replaced or removed it.

```sql
update public.member_page_banners
set status = 'approved'
where profile_id = '<PROFILE UUID>' and banner_id = '<BANNER UUID>' and status = 'pending'
returning profile_id, banner_id, status;
```

For removal from public view, set that exact version's status to `hidden`. You can use **Table Editor → member_banner_reports** to read image reports privately, or list by time in SQL. Reports identify the image version they refer to. The app retains only one banner file per member; a report referring to a replaced or removed version does not keep that prior file.

```sql
select profile_id, banner_id, reason, created_at
from public.member_banner_reports
order by created_at desc;
```

Ordinary member accounts have no direct table access to banners or reports, no approval RPC, and no admin privileges. Keep any moderation notes and downloaded images private.
