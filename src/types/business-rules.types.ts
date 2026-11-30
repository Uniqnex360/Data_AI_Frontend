export enum RuleCategory{
    ENRICHMENT='enrichment',
    AGGREGATION='aggregation',
    EXTRACTION='extraction',
    STANDARDIZATION='standardization'
}
export type AttributeValue = string | number | boolean | {
  value: string | number;
  uom?: string;
};
export interface RuleExecuteResponse {
  status: string;
  output: RuleOutputData
  execution_time_ms: number;
  executed_at: string;
}
export interface RuleExecutionLog {
  id: string;
  product_id?: string;
  input_data?: RuleExecutionContext
  output_data?:RuleOutputData
  status: string;
  error_message?: string;
  execution_time_ms?: number;
  executed_at: string;
}
export interface RuleExecutionContext{
  product_name?:string
  brand?:string
  category?:string
  sku?:string
  mpn?:string
  description?:string
  [key: string]: AttributeValue | undefined;
}
export interface RuleOutputData{
  [key:string]:AttributeValue
}
export enum RuleStatus{
    ACTIVE='active',
    INACTIVE='inactive',
}
export type PromptType = 
  | "extraction"
  | "pdf_extraction"
  | "unification"
  | "validation"
  | "enrichment"
  | "standardization";
export type ResponseSchema =
  | "ExtractionResponse"
  | "UnifiedStandardizedResponse"
  | "ValidationResponse"
  | "EnrichmentResponse";
export interface RulePrompt {
  id: string;
  rule_id: string;
  prompt_name: string;
  prompt_type: PromptType;        
  response_schema: ResponseSchema; 
  prompt_text: string;
  description?: string;
  priority: number;
  variables: string[];
  status: RuleStatus;
  execution_count: number;
  last_executed_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface RulePromptCreate {
  prompt_name: string;
  prompt_type?: PromptType;        
  response_schema?: ResponseSchema; 
  prompt_text: string;
  stage: string;
  description?: string;
  priority?: number;
  variables?: string[];
  status?: RuleStatus;
} 
export interface RulePromptUpdate {
  prompt_name?: string;
  prompt_type?: PromptType;        
  response_schema?: ResponseSchema; 
  prompt_text?: string;
  description?: string;
  priority?: number;
  variables?: string[];
  status?: RuleStatus;
}
export interface BusinessRule {
  id: string;
  rule_id: string;
  title: string;
  category: RuleCategory;
  description?: string;
  status: RuleStatus;
  operation_mode?: string;  
  use_case?: string;        
  prompts: RulePrompt[];
  is_system: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string;
}
export interface BusinessRuleCreate {
  title: string;
  category: RuleCategory;
  description?: string;
  status?: RuleStatus;
  operation_mode?: string;  
  use_case?: string;        
}
export interface BusinessRuleUpdate {
  title?: string;
  description?: string;
  prompt?: string;
  variables?: string[];
  status?: RuleStatus;
  priority?: number;
}
export  interface BusinessRuleResponse{
    rule:BusinessRule[]
    total:number
    category_count:Record<string,number>
}
export interface BusinessRuleListResponse {
  rules: BusinessRule[];
  total: number;
  category_counts: Record<string, number>;
}
export interface RuleExecuteRequest{
    context:RuleExecutionContext
}
export interface AggregatedAttributeValue{
  value:string
  confidence:number
  source_id:string
}
export interface AggregatedAttribute{
  id:string
  product_id:string
  attribute_name:string
  has_conflict:boolean
  values:AggregatedAttributeValue[]
}
export interface AggregationTabProps {
  projectId?: string;
  initialFilter?: string;
   onNavigate?: (tab: string, filterStatus?: string) => void;
    onNavigateToProject?: (tab: string, projectId: string) => void; 
}
export interface Project {
  id: string;
  name: string;
  client?: string;
  use_case?: string;
  completeness_score?:number
  operation_mode?:string;
  product_count?: number;
  source_status?: string;
  created_at?: string;  
   algorithm_used?: string;
  updated_at?: string; 
  processing_status?:
    | "pending"
    | "failed"
    | "completed"
    | "processing";
  aggregated_count?:number
  cleaned_count?:number
  failed_count?:number
  pending_count?:number
  enriched_count?: number;     
}
export interface Product {
  id: string;
  product_name: string;
  product_code: string;
  brand_name: string;
  brand_id?: string;
  brand_code?: string;
  category_1?: string;
  category_2?: string;
  category_3?: string;
  category_4?: string;
  category_5?: string;
  category_6?: string;
  category_7?: string;
  category_8?: string;
  category_id?: string;
  taxonomy?: string;
   cleansed_attribute_count?: number; 
  mpn?: string;
  sku?: string;
  gtin?: string;
  ean?: string;
  upc?: string;
  unspc?: string;
  model_number?: string;
  parent_sku?: string;
  description?: string;
  short_description?: string;
  long_description?: string;
  features?: string[];
  attributes?: Record<string, AttributeValue>;
  attributes_dict?: Record<string, {
    value: string;
    unit?: string;
    uom?: string;
  }>;
  attribute_names?: string[];
  attribute_count?: number;
  dynamic_attributes?: any[];
  validation_conflicts?: Record<string, string>;
  image_assets?:Array<{
      image_url: string;
    source_page_url?: string;
    source_type?: string;
    is_primary?: boolean;
  }
  >
  images?: Record<string, { name: string; url: string }>;
  video_url_1?: string;
  video_url_2?: string;
  video_url_3?: string;
  video_name_1?: string;
  video_name_2?: string;
  video_name_3?: string;
  videos?: Record<string, { name: string; url: string }>;
  document_url_1?: string;
  document_url_2?: string;
  document_url_3?: string;
  document_url_4?: string;
  document_url_5?: string;
  document_name_1?: string;
  document_name_2?: string;
  document_name_3?: string;
  document_name_4?: string;
  document_name_5?: string;
  documents?: Record<string, { name: string; url: string }>;
  source_url?: string;
  sources_consulted?: string[];
  completeness_score?: number;
  data_quality_score?: number;
  enrichment_status: string;
  workflow_stage?: string;
  meta_title?: string;
  meta_description?: string;
  search_keywords?: string;
  currency?: string;
  base_price?: number;
  sale_price?: number;
  list_price?: number;
  weight?: string;
  weight_unit?: string;
  length?: string;
  width?: string;
  height?: string;
  dimension_unit?: string;
  country_of_origin?: string;
  warranty?: string;
  vendor_id?: string;
  vendor_name?: string;
  vendor_code?: string;
  industry_id?: string;
  industry_name?: string;
  industry_code?: string;
  product_type?: string;
  lifecycle_stage?: string;
  launch_date?: string;
  discontinue_status?: string;
  certification?: string;
  safety_standard?: string;
  hazardous_material?: string;
  prop65_warning?: string;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
  needs_enrichment?: boolean;
  ready_for_export?: boolean;
  manual_edit_count?: number;
  aggregation_index?: number;
  routed_to_enrichment_at?: string | null;
  used_llms?: string[];
  last_algorithm_used?: string | null;
}
export interface AttributeValue {
  name?: string;
  value: string;
  unit?: string | null;
  uom?: string | null;
  confidence?: number;
  sources?: string[];
  extraction_algorithm?: string;
}
export interface Source {
  id: string;
  source_type: string;
  source_url: string;
  project_id: string;
  status: string;
  content_data?: any;
  source_metadata?: Record<string, any>;
  uploaded_at?: string;
  created_at?: string;
}
export interface ManualProductData {
  brand: string;
  title: string;
  manufacturer: string;
  sku: string;
  mpn: string;
  model: string;
  upc_ean_gtin: string;
  variant_sku: string;
  variant_mpn: string;
  variant_model: string;
  taxonomy: string;
  price: string;
  stock: string;
}
export type OperationMode='aggregation'|'cleaning'|'enrichment'|'pdf_extraction'
export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  totalProducts: number;
  publishedProducts: number;
  catalogHealth: number;
  totalBrands?: number;
totalCategories?: number;
}
export interface TimelineParams {
  projectId?: string;
  period?: string;
  startDate?: string;
  endDate?: string;
}
export interface BrandFlowParams {
  projectId?: string;
  startDate?: string;
  endDate?: string;
}
export interface CategoryParams {
  projectId?: string;
  startDate?: string;
  endDate?: string;
} 
export interface BrandAttributesParams {
  projectId?: string;
  startDate?: string;
  endDate?: string;
}
export type UserRole = "admin" | "editor" | "viewer";
export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active?: boolean;
}
export interface ProjectWithStats {
  id: string;
  name: string;
  client?: string;
  status: string;
  totalProducts: number;
  aggregatedProducts: number;
  pendingProducts: number;
  failedProducts: number;
  aggregationStatus: string;
  algorithm_used?: string;  
}
export interface AggregationJob {
  id: string;
  project_id: string;
  status: string;
  total_products: number;
  successful: number;
  failed: number;
  progress_percent?: number;
  progress_percentage?: number;
  job_id?: string;  
  current_product?: string;
  error_message?: string;
}
export type ProjectStatus = "in_progress" | "partially_completed" | "completed" | "failed" | "yet_to_start";
export interface ProjectOverview {
  id: string;
  name: string;
  import_file_name?: string;
source_processing_status?: string;
  description?: string;
  totalProducts: number;
  aggregated: number;
  enrichment: number;
  cleaning: number;
  enrichmentFailed?: number;
  aggregationFailed?: number;
  overallPct: number;
  status: ProjectStatus;
  lastActive: string;
  operationMode?: string;
  useCase?: string;
}
export type DateRangeParams = {
  start_date?: string;
  user_id?: string; 
  end_date?: string;
  date_field?: "created_at" | "updated_at";
};
export interface ExpandedStats {
  success: number;
  failed: number;
  pending: number;
}
export interface ProjectsTableProps {
  projects: Project[];
  loading: boolean;
  selectedProjectIds: Set<string>;
  aggregatingProjects: Set<string>;
  projectEnrichmentCounts: Record<string, number>;
  onToggleSelectAll: () => void;
  onToggleProjectSelection: (projectId: string, e?: React.MouseEvent) => void;
  onSelectProject: (projectId: string) => void;
  selectedProjectId: string | null;
}
export interface ProjectProductsViewProps {
  project: Project;
  products: Product[];
  loading: boolean;
  expandedStats: ExpandedStats;
  statusFilter: Set<string>;
  selectedProductIds: Set<string>;
  isExpandedProjectSelected: boolean;
  aggregatingProjects: Set<string>;
  extractingPdf: Set<string>;
  currentPage: number;
  totalPages: number;
  paginatedProducts: Product[];
  filteredExpandedProducts: Product[];
  startIndex: number;
  onClose: () => void;
  onToggleStatusFilter: (status: "completed" | "failed" | "pending") => void;
  onSelectAllProducts: (checked: boolean) => void;
  onToggleProductSelection: (productId: string, checked: boolean) => void;
  onViewAttributes: (productId: string) => void;
  onAggregateAll: () => void;
  onExtractAll: () => void;
  onAggregate: (productId: string) => void;
  onExtractFreshMpn: (productId: string, mpn: string) => void;
  onExtractFromPdf: (productId: string, mpn: string) => void;
  onBlindExtract: (productId: string) => void;
  onPageChange: (page: number) => void;
  selectedProductId: string | null;
}
export interface ProductAttributesViewProps {
  isOpen: boolean;
  product: Product | undefined;
  attributes: AggregatedAttribute[];
  loading: boolean;
  project: Project | undefined;
  onClose: () => void;
  onAggregate: (productId: string) => void;
  onBack: () => void;
}
export interface FiltersBarProps {
  selectedLLM: string;
  llmOptions: Array<{ value: string; label: string }>;
  selectedUseCase: string;
  useCases: string[];
  selectedProjectId: string;
  filteredProjects: Project[];
  projectStatusFilter: string;
  categoryFilter: string;
  availableCategories: string[];
  brandFilter: string;
  availableBrands: string[];
  statusFilter: Set<string>;
  onLLMChange: (value: string) => void;
  onUseCaseChange: (value: string) => void;
  onProjectChange: (value: string) => void;
  onProjectStatusChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onReset: () => void;
  showReset: boolean;
}
export interface EnrichmentTabProps {
  projectId?: string;
  initialFilter?: string;
  onNavigate?: (tab: string, filterStatus?: string) => void;
  onNavigateToProject?: (tab: string, projectId: string) => void;  
}
export type ValidationDecision = 'approved' | 'rejected';
export interface PendingValidation {
  id: string;
  product_code: string;
  project_id: string | null;
  pdf_url: string;
  source_page_url: string;
  status: string;
  created_at: string | null;
}

// ==========================================
// Data Quality & Product Readiness Engine
// ==========================================

export type FieldAssessmentStatus =
  | 'COMPLETE'
  | 'MISSING'
  | 'INVALID'
  | 'CONFLICT'
  | 'UNVERIFIED'
  | 'NOT_APPLICABLE'
  | 'NOT_ASSESSED';

export type ReadinessStatus =
  | 'Ready'
  | 'Almost Ready'
  | 'Needs Improvement'
  | 'Not Ready'
  | 'BLOCKED';

export interface DimensionBreakdown {
  completeness: number;
  validity: number;
  accuracy_confidence: number;
  consistency: number;
  uniqueness: number;
  coverage: {
    completeness_assessed: boolean;
    validity_assessed: boolean;
    accuracy_assessed: boolean;
    consistency_assessed: boolean;
    uniqueness_assessed: boolean;
    is_provisional: boolean;
    renormalized: boolean;
  };
}

export interface ReadinessBreakdownGroup {
  group_name: string;
  weight: number;
  score: number;
  passed_checks: number;
  total_checks: number;
  status: 'PASS' | 'FAIL' | 'PARTIAL' | 'N/A';
}

export interface ProductAttributeAssessment {
  id?: string;
  product_id: string;
  attribute_name: string;
  expected_value_type?: string;
  extracted_value?: string | null;
  field_status: FieldAssessmentStatus;
  importance_weight: number;
  source_url?: string | null;
  source_confidence?: number | null;
  validation_result?: string | null;
  issue_type?: string | null;
  severity?: 'critical' | 'high' | 'medium' | 'low' | null;
  issue_reason?: string | null;
  recommendation?: string | null;
  auto_fix_eligible?: boolean;
  potential_score_gain?: number;
}

export interface BeforeAfterField {
  field_name: string;
  before_value: string | null;
  after_value: string | null;
  stage: 'aggregation' | 'cleansing' | 'enrichment';
}

export interface ProductQualityAssessment {
  id?: string;
  product_id: string;
  quality_score: number;
  readiness_score: number;
  readiness_profile: string;
  quality_status: string;
  readiness_status: ReadinessStatus;
  is_blocked: boolean;
  critical_blockers: string[];
  dimension_scores: DimensionBreakdown;
  readiness_breakdown: ReadinessBreakdownGroup[];
  assessed_fields_count: number;
  total_expected_fields: number;
  not_assessed_count: number;
  assessment_version: string;
  profile_version: string;
  assessed_at: string;
  attribute_assessments: ProductAttributeAssessment[];
  before_after?: BeforeAfterField[];
}

export interface QualityScorecardSummary {
  avg_dqs: number;
  avg_prs: number;
  avg_completeness: number;
  ready_count: number;
  almost_ready_count: number;
  needs_improvement_count: number;
  not_ready_count: number;
  blocked_count: number;
  total_assessed: number;
  dimensions: {
    completeness: number;
    validity: number;
    accuracy_confidence: number;
    consistency: number;
    uniqueness: number;
  };
  scoring_weights: {
    completeness: number;
    validity: number;
    accuracy_confidence: number;
    consistency: number;
    uniqueness: number;
  };
}

export interface QualityRecommendationItem {
  id: string;
  field_name: string;
  issue_type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  affected_products: number;
  expected_score_gain: number;
  recommended_action: string;
  is_critical_blocker: boolean;
  sample_product_ids?: string[];
}

export interface JobMonitorItem {
  id: string;
  project_id: string;
  project_name: string;
  job_type: 'aggregation' | 'cleansing' | 'enrichment';
  status: 'pending' | 'processing' | 'running' | 'completed' | 'failed';
  total_products: number;
  successful: number;
  failed: number;
  progress_percentage: number;
  duration_seconds?: number | null;
  current_product?: string | null;
  error_message?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

// ==========================================
// Reports Module
// ==========================================

export type ReportType =
  | 'brand_performance'
  | 'monthly_intelligence'
  | 'data_quality'
  | 'category_performance'
  | 'enrichment_impact'
  | 'source_performance';

export interface ReportFilterParams {
  client?: string;
  project_id?: string;
  brand?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
  period_label?: string;
}

export interface GeneratedReport {
  id: string;
  report_type: ReportType;
  report_name: string;
  client?: string | null;
  project_id?: string | null;
  project_name?: string | null;
  brand?: string | null;
  category?: string | null;
  period_label: string;
  start_date: string;
  end_date: string;
  format: 'PDF' | 'XLSX' | 'CSV';
  generated_at: string;
  generated_by?: string | null;
  payload: Record<string, any>;
}

export interface ReportSchedule {
  id: string;
  report_type: ReportType;
  frequency: 'weekly' | 'monthly';
  day_of_week?: number | null;
  day_of_month?: number | null;
  recipients: string[];
  filters: ReportFilterParams;
  is_active: boolean;
  last_run_at?: string | null;
  next_run_at?: string | null;
  created_at: string;
}