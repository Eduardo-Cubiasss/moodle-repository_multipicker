---
title: Capabilities
summary: The capability of the repository, who has it by default and where it is checked.
order: 40
---

| Capability | Default roles | Allows the user to |
|---|---|---|
| `repository/multipicker:view` | Editing teacher, Manager | Open Server files multipicker in the file picker and import with it (**Select several Server files at once**) |

The capability is checked where the file manager is: in the activity, the course or the user context of the form. To change who can use the repository in one course or one activity, override the capability for a role there, in **Permissions**.

The capability does not give access to any file. Which files and folders each person can select is decided by the same file permissions as in **Server files**: the ones each course, activity and file area of Moodle applies to its own files.

> [!NOTE]
> Like every repository, Server files multipicker must also be **Enabled and visible** in **Site administration > Plugins > Repositories > Manage repositories**. Without it, nobody sees it, whatever their capabilities.
