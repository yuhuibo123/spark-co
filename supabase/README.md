# Spark Co Supabase Schema

已成功执行的初始化脚本：`migrations/001_init.sql`。

第一版默认单用户：`default_user`。

第一版采集主平台：小红书 `xhs`。

初始化完成后，Table Editor 应看到以下核心表：

- `creator_profiles`
- `collection_tasks`
- `collected_items`
- `library_items`
- `creation_sessions`
- `creation_messages`
- `creation_session_collected_items`
- `creation_session_library_items`
- `workspaces`
- `review_records`

本项目不启用前端直连数据库，所有读写都应通过 Next.js 服务端 API 使用 service role key。

本地连接配置在项目根目录 `.env.local`：

```env
SUPABASE_URL=https://gzozwxuccxklyazvfhwd.supabase.co
SUPABASE_SERVICE_ROLE_KEY=PASTE_YOUR_SUPABASE_SECRET_KEY_HERE
```

把 `PASTE_YOUR_SUPABASE_SECRET_KEY_HERE` 替换成 Supabase Settings → API Keys → Secret keys 下的 `sb_secret_...`。
