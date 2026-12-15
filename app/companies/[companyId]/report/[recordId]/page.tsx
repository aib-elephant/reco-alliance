import ReportScreen from "@/screens/Report";

type Props = {
  params: Promise<{
    companyId: string;
    recordId: string;
  }>;
};

const ReportPage = async ({ params }: Props) => {
  const { companyId, recordId } = await params;
  return <ReportScreen companyId={companyId} recordId={recordId} />;
};

export default ReportPage;
