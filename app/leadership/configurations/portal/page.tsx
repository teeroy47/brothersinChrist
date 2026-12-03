import { CategoryConfigEditor } from "@/src/components/leadership/config-editor";

export default function PortalConfigurationsPage() {
  return (
    <CategoryConfigEditor
      category="SECURITY"
      sectionTitle="Joining & Portal"
      sectionDescription="Choose how new men join the fellowship, sign-in length, Scripture anchor, and notices."
    />
  );
}
