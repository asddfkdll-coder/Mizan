import { useState } from "react";
import { trpc } from "@/providers/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileText,
  BookOpen,
  Activity,
  ArrowRight,
  Loader2,
  Shield,
  Search,
} from "lucide-react";

// Status badge component
function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, { color: string; label: string; icon: typeof CheckCircle2 }> = {
    ready: { color: "bg-green-100 text-green-800 border-green-300", label: "جاهز", icon: CheckCircle2 },
    draft: { color: "bg-gray-100 text-gray-800 border-gray-300", label: "مسودة", icon: FileText },
    pending_info: { color: "bg-yellow-100 text-yellow-800 border-yellow-300", label: "بانتظار بيانات", icon: AlertTriangle },
    has_warnings: { color: "bg-orange-100 text-orange-800 border-orange-300", label: "تحذيرات", icon: AlertTriangle },
    approved: { color: "bg-emerald-100 text-emerald-800 border-emerald-300", label: "معتمد", icon: CheckCircle2 },
    rejected: { color: "bg-red-100 text-red-800 border-red-300", label: "مرفوض", icon: XCircle },
    error: { color: "bg-red-100 text-red-800 border-red-300", label: "خطأ", icon: XCircle },
  };

  const v = variants[status] || variants.draft;
  const Icon = v.icon;

  return (
    <Badge variant="outline" className={`${v.color} flex items-center gap-1`}>
      <Icon size={12} />
      {v.label}
    </Badge>
  );
}

// Conflict severity badge
function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: "bg-red-100 text-red-800",
    high: "bg-orange-100 text-orange-800",
    medium: "bg-yellow-100 text-yellow-800",
    low: "bg-blue-100 text-blue-800",
  };
  return (
    <Badge className={`${colors[severity] || colors.low} text-xs`}>
      {severity === "critical" ? "حرج" : severity === "high" ? "عالي" : severity === "medium" ? "متوسط" : "منخفض"}
    </Badge>
  );
}

// Sample operation types for demo
const SAMPLE_OPERATIONS = [
  {
    name: "مصروف إيجار مكتب",
    operation: {
      type: "expense" as const,
      amount: { value: 15000, currency: "SAR", originalText: "خمسة عشر ألف ريال" },
      date: { value: new Date().toISOString(), originalText: "اليوم", isApproximate: true },
      party: { name: "شركة العقارات الذهبية", type: "vendor" as const },
      paymentMethod: "bank_transfer",
      description: "إيجار مكتب الشهر الحالي",
      reference: "RENT-2024-001",
    },
  },
  {
    name: "مبيعات نقدية",
    operation: {
      type: "sale" as const,
      amount: { value: 25000, currency: "SAR", originalText: "خمسة وعشرون ألف ريال" },
      date: { value: new Date().toISOString(), originalText: "اليوم" },
      party: { name: "عميل أحمد السعيد", type: "customer" as const },
      paymentMethod: "cash",
      description: "بيع منتجات للعميل أحمد",
      reference: "SALE-2024-001",
    },
  },
  {
    name: "تحويل بنكي",
    operation: {
      type: "transfer" as const,
      amount: { value: 50000, currency: "SAR", originalText: "خمسون ألف ريال" },
      date: { value: new Date().toISOString(), originalText: "اليوم" },
      party: { name: "صندوق الشركة", type: "cash" as const },
      paymentMethod: "bank_transfer",
      description: "تحويل من الصندوق إلى البنك الأهلي",
      reference: "TRF-2024-001",
    },
  },
  {
    name: "سلفة موظف",
    operation: {
      type: "loan" as const,
      amount: { value: 3000, currency: "SAR", originalText: "ثلاثة آلاف ريال" },
      date: { value: new Date().toISOString(), originalText: "اليوم" },
      party: { name: "خالد العمري", type: "employee" as const },
      paymentMethod: "cash",
      description: "سلفة شهرية للموظف خالد",
      reference: "LOAN-2024-001",
    },
  },
];

export default function AccountingEnginePage() {
  const [selectedSample, setSelectedSample] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");

  // Get engine status
  const { data: engineStatus } = trpc.accountingEngine.status.useQuery();

  // Process mutation
  const processMutation = trpc.accountingEngine.process.useMutation();

  // Process sample
  const handleProcess = async () => {
    const sample = SAMPLE_OPERATIONS[selectedSample];
    await processMutation.mutateAsync({
      operation: sample.operation,
      userId: 1,
    });
  };

  const result = processMutation.data;
  const isProcessing = processMutation.isPending;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center">
              <Calculator size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">محرك المحاسبة الذكي</h1>
              <p className="text-xs text-gray-500">Phase 2 - Accounting Intelligence Engine v2.0.0</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={engineStatus?.status || "active"} />
            <Badge variant="outline" className="bg-blue-50 text-blue-800">
              <BookOpen size={12} className="ml-1" />
              {engineStatus?.chartOfAccountsSize || 78} حساب
            </Badge>
            <Badge variant="outline" className="bg-purple-50 text-purple-800">
              <Shield size={12} className="ml-1" />
              {engineStatus?.rulesCount || 40} قاعدة
            </Badge>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="overview">
              <Activity size={14} className="ml-1" />
              نظرة عامة
            </TabsTrigger>
            <TabsTrigger value="demo">
              <Calculator size={14} className="ml-1" />
              تجربة المحرك
            </TabsTrigger>
            <TabsTrigger value="coa">
              <BookOpen size={14} className="ml-1" />
              شجرة الحسابات
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Engine Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity size={18} className="text-emerald-600" />
                    معلومات المحرك
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">الاسم</span>
                    <span className="font-medium">{engineStatus?.engine || "mizan-accounting-engine"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">الإصدار</span>
                    <span className="font-medium">{engineStatus?.version || "2.0.0"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">المرحلة</span>
                    <span className="font-medium">{engineStatus?.phase || "Phase 2"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">الحالة</span>
                    <StatusBadge status={engineStatus?.status || "active"} />
                  </div>
                </CardContent>
              </Card>

              {/* Supported Operations */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText size={18} className="text-blue-600" />
                    العمليات المدعومة
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {(engineStatus?.supportedOperations || [
                      "expense", "revenue", "purchase", "sale", "transfer",
                      "debt", "loan", "advance", "salary", "rent",
                      "invoice", "discount", "tax", "deposit", "withdrawal",
                    ]).map((op) => (
                      <Badge key={op} variant="outline" className="bg-gray-50">
                        {translateOperationType(op)}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Features */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield size={18} className="text-purple-600" />
                    الميزات
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {(engineStatus?.features || [
                      "account_mapping", "validation", "conflict_detection",
                      "decision_tracing", "tax_calculation", "missing_data_detection",
                    ]).map((f) => (
                      <Badge key={f} variant="outline" className="bg-emerald-50 text-emerald-800">
                        <CheckCircle2 size={10} className="ml-1" />
                        {translateFeature(f)}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Architecture */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-base">هيكل المحرك</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { title: "مدخلات", desc: "StructuredOperation من المرحلة الأولى", color: "bg-blue-50" },
                    { title: "المصنف", desc: "تحليل وتصنيف نوع العملية", color: "bg-green-50" },
                    { title: "محرك القواعد", desc: "ربط الحسابات وتطبيق القواعد", color: "bg-purple-50" },
                    { title: "المدقق", desc: "التحقق من الصحة واكتشاف التعارضات", color: "bg-orange-50" },
                    { title: "باني القيد", desc: "بناء القيد المحاسبي المزدوج", color: "bg-pink-50" },
                    { title: "مسجل القرارات", desc: "Document every decision", color: "bg-teal-50" },
                    { title: "مخرجات", desc: "AccountingTransaction جاهز للتنفيذ", color: "bg-indigo-50" },
                  ].map((step, i) => (
                    <div key={i} className={`${step.color} p-4 rounded-lg`}>
                      <div className="flex items-center gap-2 mb-2">
                        <ArrowRight size={14} className="text-gray-400" />
                        <h3 className="font-medium text-sm">{step.title}</h3>
                      </div>
                      <p className="text-xs text-gray-600">{step.desc}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Demo Tab */}
          <TabsContent value="demo">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Input Panel */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calculator size={18} />
                    البيانات المدخلة
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Sample selector */}
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">اختر عملية نموذجية:</label>
                    <div className="grid grid-cols-2 gap-2">
                      {SAMPLE_OPERATIONS.map((sample, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedSample(i)}
                          className={`p-3 rounded-lg text-right text-sm transition-all ${
                            selectedSample === i
                              ? "bg-emerald-50 border-2 border-emerald-500 text-emerald-900"
                              : "bg-gray-50 border-2 border-transparent hover:bg-gray-100"
                          }`}
                        >
                          {sample.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Operation details */}
                  <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">النوع:</span>
                      <Badge>{translateOperationType(SAMPLE_OPERATIONS[selectedSample].operation.type)}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">المبلغ:</span>
                      <span className="font-medium">
                        {SAMPLE_OPERATIONS[selectedSample].operation.amount.value.toLocaleString()}{" "}
                        {SAMPLE_OPERATIONS[selectedSample].operation.amount.currency}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">الطرف:</span>
                      <span>{SAMPLE_OPERATIONS[selectedSample].operation.party.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">الوصف:</span>
                      <span>{SAMPLE_OPERATIONS[selectedSample].operation.description}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">طريقة الدفع:</span>
                      <span>{translatePaymentMethod(SAMPLE_OPERATIONS[selectedSample].operation.paymentMethod || "")}</span>
                    </div>
                  </div>

                  <Button
                    onClick={handleProcess}
                    disabled={isProcessing}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 size={16} className="ml-2 animate-spin" />
                        جاري المعالجة...
                      </>
                    ) : (
                      <>
                        <Calculator size={16} className="ml-2" />
                        معالجة العملية
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Output Panel */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText size={18} />
                    النتيجة
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {result ? (
                    <div className="space-y-4">
                      {/* Status */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">الحالة:</span>
                        <StatusBadge status={result.transaction.status} />
                      </div>

                      {/* Reference */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">الرقم:</span>
                        <span className="font-mono text-sm">{result.transaction.reference}</span>
                      </div>

                      {/* Entries */}
                      <div>
                        <h4 className="text-sm font-medium mb-2">بنود القيد:</h4>
                        <div className="space-y-2">
                          {result.transaction.entries.map((entry, i) => (
                            <div
                              key={i}
                              className={`flex justify-between p-2 rounded text-sm ${
                                entry.entryType === "debit"
                                  ? "bg-blue-50 border-r-2 border-blue-500"
                                  : "bg-green-50 border-r-2 border-green-500"
                              }`}
                            >
                              <div>
                                <span className="font-medium">{entry.accountName}</span>
                                <span className="text-xs text-gray-500 mr-2">({entry.accountCode})</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={
                                    entry.entryType === "debit"
                                      ? "bg-blue-100 text-blue-800"
                                      : "bg-green-100 text-green-800"
                                  }
                                >
                                  {entry.entryType === "debit" ? "مدين" : "دائن"}
                                </Badge>
                                <span className="font-mono font-medium">
                                  {entry.amount.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Balance check */}
                      <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                        <span className="text-sm">
                          {result.transaction.isBalanced ? (
                            <span className="text-green-600 flex items-center gap-1">
                              <CheckCircle2 size={14} />
                              القيد متوازن
                            </span>
                          ) : (
                            <span className="text-red-600 flex items-center gap-1">
                              <XCircle size={14} />
                              القيد غير متوازن
                            </span>
                          )}
                        </span>
                        <span className="text-sm text-gray-500">
                          {result.processingTimeMs}ms
                        </span>
                      </div>

                      {/* Conflicts */}
                      {result.conflicts.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium mb-2 text-red-600">
                            التعارضات ({result.conflicts.length}):
                          </h4>
                          <div className="space-y-2">
                            {result.conflicts.map((conflict, i) => (
                              <div key={i} className="p-2 bg-red-50 rounded text-sm">
                                <div className="flex items-center gap-2 mb-1">
                                  <SeverityBadge severity={conflict.severity} />
                                  <span className="font-medium">{conflict.message}</span>
                                </div>
                                {conflict.suggestedResolution && (
                                  <p className="text-xs text-gray-600 mr-14">
                                    {conflict.suggestedResolution}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Missing data */}
                      {result.missingDataRequests.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium mb-2 text-yellow-600">
                            بيانات ناقصة ({result.missingDataRequests.length}):
                          </h4>
                          <div className="space-y-2">
                            {result.missingDataRequests.map((req, i) => (
                              <div key={i} className="p-2 bg-yellow-50 rounded text-sm">
                                <div className="flex items-center gap-2">
                                  <Badge
                                    variant="outline"
                                    className={
                                      req.priority === "required"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-yellow-100 text-yellow-800"
                                    }
                                  >
                                    {req.priority === "required" ? "إلزامي" : "مستحسن"}
                                  </Badge>
                                  <span>{req.question}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Suggested actions */}
                      {result.suggestedActions.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium mb-2">الإجراءات المقترحة:</h4>
                          <div className="space-y-2">
                            {result.suggestedActions.map((action, i) => (
                              <div key={i} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                                <span>{action.description}</span>
                                {action.autoApplicable && (
                                  <Badge className="bg-emerald-100 text-emerald-800 text-xs">
                                    تلقائي
                                  </Badge>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Decision trace */}
                      {result.transaction.decisionTrace && (
                        <div className="p-3 bg-purple-50 rounded-lg">
                          <h4 className="text-sm font-medium mb-1 text-purple-800">
                            سجل القرارات:
                          </h4>
                          <p className="text-xs text-purple-600">
                            {result.transaction.decisionTrace.steps.length} خطوة | ثقة:{" "}
                            {(result.transaction.decisionTrace.overallConfidence * 100).toFixed(0)}%
                          </p>
                          <div className="mt-2 space-y-1">
                            {result.transaction.decisionTrace.steps.map((step, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs">
                                <ArrowRight size={10} className="text-purple-400" />
                                <span>{step.reason}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-gray-400">
                      <Calculator size={48} className="mx-auto mb-4 opacity-30" />
                      <p>اختر عملية واضغط "معالجة"</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* COA Tab */}
          <TabsContent value="coa">
            <ChartOfAccountsView />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// Chart of Accounts Component
function ChartOfAccountsView() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");

  const { data: accounts = [] } = trpc.accountingEngine.getChartOfAccounts.useQuery(
    { category: category || undefined, search: search || undefined },
    { enabled: true }
  );

  const categories = [
    { value: "", label: "الكل" },
    { value: "assets", label: "الأصول" },
    { value: "liabilities", label: "الخصوم" },
    { value: "equity", label: "حقوق الملكية" },
    { value: "revenue", label: "الإيرادات" },
    { value: "cogs", label: "تكلفة المبيعات" },
    { value: "expenses", label: "المصروفات" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <BookOpen size={18} className="text-emerald-600" />
          شجرة الحسابات المعتمدة
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <div className="flex gap-4 mb-4">
          <div className="flex-1 relative">
            <Search size={16} className="absolute right-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="بحث في الحسابات..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-10 pl-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        {/* Accounts table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-right font-medium">الكود</th>
                <th className="px-4 py-2 text-right font-medium">الاسم العربي</th>
                <th className="px-4 py-2 text-right font-medium">الاسم الإنجليزي</th>
                <th className="px-4 py-2 text-right font-medium">الفئة</th>
                <th className="px-4 py-2 text-right font-medium">الرصيد الطبيعي</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {accounts.map((account) => (
                <tr key={account.code} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-gray-600">{account.code}</td>
                  <td className="px-4 py-2 font-medium">{account.nameAr}</td>
                  <td className="px-4 py-2 text-gray-500 text-xs">{account.nameEn}</td>
                  <td className="px-4 py-2">
                    <Badge variant="outline" className="text-xs">
                      {translateCategory(account.category)}
                    </Badge>
                  </td>
                  <td className="px-4 py-2">
                    <Badge
                      className={
                        account.normalBalance === "debit"
                          ? "bg-blue-100 text-blue-800 text-xs"
                          : "bg-green-100 text-green-800 text-xs"
                      }
                    >
                      {account.normalBalance === "debit" ? "مدين" : "دائن"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// Translation helpers
function translateOperationType(type: string): string {
  const map: Record<string, string> = {
    expense: "مصروفات",
    revenue: "إيرادات",
    purchase: "مشتريات",
    sale: "مبيعات",
    transfer: "تحويل",
    debt: "ديون",
    loan: "سلف",
    advance: "عهدة",
    salary: "مرتبات",
    rent: "إيجار",
    invoice: "فاتورة",
    discount: "خصم",
    tax: "ضريبة",
    bank_reconcile: "تسوية بنكية",
    deposit: "إيداع",
    withdrawal: "سحب",
    unknown: "غير معروف",
  };
  return map[type] || type;
}

function translatePaymentMethod(method: string): string {
  const map: Record<string, string> = {
    cash: "نقداً",
    bank_transfer: "تحويل بنكي",
    credit_card: "بطاقة ائتمان",
    debit_card: "بطاقة مدى",
    check: "شيك",
    online_payment: "دفع إلكتروني",
    crypto: "عملة رقمية",
    unknown: "غير محدد",
  };
  return map[method] || method;
}

function translateCategory(cat: string): string {
  const map: Record<string, string> = {
    assets: "أصول",
    liabilities: "خصوم",
    equity: "حقوق ملكية",
    revenue: "إيرادات",
    cogs: "تكلفة المبيعات",
    expenses: "مصروفات",
    subsidiary: "حسابات تفصيلية",
  };
  return map[cat] || cat;
}

function translateFeature(f: string): string {
  const map: Record<string, string> = {
    account_mapping: "ربط الحسابات",
    validation: "التحقق",
    conflict_detection: "اكتشاف التعارضات",
    decision_tracing: "تتبع القرارات",
    tax_calculation: "حساب الضريبة",
    missing_data_detection: "اكتشاف البيانات الناقصة",
    chart_of_accounts: "شجرة الحسابات",
  };
  return map[f] || f;
}
