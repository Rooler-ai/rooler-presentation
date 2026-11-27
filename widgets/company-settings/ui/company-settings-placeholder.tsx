import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";

export type CompanySettingsPlaceholderProps = {
  title: string;
  description: string;
};

export const CompanySettingsPlaceholder = ({
  title,
  description,
}: CompanySettingsPlaceholderProps) => (
  <Card>
    <CardHeader>
      <CardTitle className="text-lg">{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Coming soon.
      </p>
    </CardContent>
  </Card>
);
