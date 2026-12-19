export type ChecklistStatus = 'pending' | 'done';

export type ExtractedField = {
  label: string;
  value: string;
  confidence: 'high' | 'medium' | 'low';
};

export type ChecklistItem = {
  id: string;
  title: string;
  detail: string;
  dueDate?: string;
  status: ChecklistStatus;
  category: 'review' | 'document' | 'submit' | 'follow-up' | 'payment';
};

export type ClaimStatus = 'draft' | 'in-progress' | 'ready-to-submit' | 'submitted' | 'complete';

export type Claim = {
  id: string;
  sourceText: string;
  vendor: string;
  date?: string;
  amount?: number;
  dueDate?: string;
  extractedFields: ExtractedField[];
  checklistItems: ChecklistItem[];
  status: ClaimStatus;
  createdAt: string;
};
