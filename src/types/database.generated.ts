export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      approval_snapshots: {
        Row: {
          accepted_at: string
          accepted_lines_json: NonNullable<Json>
          accepted_total_sen: number
          adjustment_sen: number
          created_at: string
          id: string
          owner_id: string
          quote_id: string
          recorded_by_owner: boolean
          session_id: string
          supersedes_snapshot_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          accepted_lines_json: NonNullable<Json>
          accepted_total_sen: number
          adjustment_sen?: number
          created_at?: string
          id?: string
          owner_id: string
          quote_id: string
          recorded_by_owner?: boolean
          session_id: string
          supersedes_snapshot_id?: string | null
        }
        Update: {
          accepted_at?: string
          accepted_lines_json?: NonNullable<Json>
          accepted_total_sen?: number
          adjustment_sen?: number
          created_at?: string
          id?: string
          owner_id?: string
          quote_id?: string
          recorded_by_owner?: boolean
          session_id?: string
          supersedes_snapshot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_snapshots_session_id_owner_id_fkey"
            columns: ["session_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "repair_sessions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "approval_snapshots_supersedes_snapshot_id_fkey"
            columns: ["supersedes_snapshot_id"]
            isOneToOne: false
            referencedRelation: "approval_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          details_json: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: string
          occurred_at: string
          owner_id: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          details_json?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: string
          occurred_at?: string
          owner_id?: string | null
          session_id?: string | null
        }
        Update: {
          action?: string
          details_json?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: string
          occurred_at?: string
          owner_id?: string | null
          session_id?: string | null
        }
        Relationships: []
      }
      comparisons: {
        Row: {
          created_at: string
          id: string
          input_hash: string
          owner_id: string
          purpose: string
          quote_ids: NonNullable<Json>
          result_json: NonNullable<Json>
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_hash: string
          owner_id: string
          purpose: string
          quote_ids: NonNullable<Json>
          result_json: NonNullable<Json>
          vehicle_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_hash?: string
          owner_id?: string
          purpose?: string
          quote_ids?: NonNullable<Json>
          result_json?: NonNullable<Json>
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparisons_vehicle_id_owner_id_fkey"
            columns: ["vehicle_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      documents: {
        Row: {
          byte_size: number
          consent_at: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["document_kind"]
          mime_type: string
          owner_id: string
          processing_status: Database["public"]["Enums"]["processing_status"]
          session_id: string | null
          storage_key: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          consent_at?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["document_kind"]
          mime_type: string
          owner_id: string
          processing_status?: Database["public"]["Enums"]["processing_status"]
          session_id?: string | null
          storage_key: string
          vehicle_id: string
        }
        Update: {
          byte_size?: number
          consent_at?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["document_kind"]
          mime_type?: string
          owner_id?: string
          processing_status?: Database["public"]["Enums"]["processing_status"]
          session_id?: string | null
          storage_key?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_vehicle_id_owner_id_fkey"
            columns: ["vehicle_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      invoice_lines: {
        Row: {
          category_code: string | null
          confidence: number | null
          created_at: string
          id: string
          invoice_id: string
          label: string
          labour_scope: string | null
          line_total_sen: number
          owner_id: string
          part_brand: string | null
          part_grade: string | null
          part_number: string | null
          quantity: number
          region: string | null
          source_locator: string | null
          unit_sen: number | null
        }
        ComputedFields: never
        Insert: {
          category_code?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          invoice_id: string
          label: string
          labour_scope?: string | null
          line_total_sen: number
          owner_id: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity: number
          region?: string | null
          source_locator?: string | null
          unit_sen?: number | null
        }
        Update: {
          category_code?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          invoice_id?: string
          label?: string
          labour_scope?: string | null
          line_total_sen?: number
          owner_id?: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity?: number
          region?: string | null
          source_locator?: string | null
          unit_sen?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_owner_id_fkey"
            columns: ["invoice_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      invoices: {
        Row: {
          adjustment_sen: number
          created_at: string
          currency: string
          document_id: string | null
          id: string
          owner_id: string
          session_id: string
          state: Database["public"]["Enums"]["invoice_state"]
          total_sen: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          adjustment_sen?: number
          created_at?: string
          currency?: string
          document_id?: string | null
          id?: string
          owner_id: string
          session_id: string
          state?: Database["public"]["Enums"]["invoice_state"]
          total_sen: number
          updated_at?: string
          version: number
        }
        Update: {
          adjustment_sen?: number
          created_at?: string
          currency?: string
          document_id?: string | null
          id?: string
          owner_id?: string
          session_id?: string
          state?: Database["public"]["Enums"]["invoice_state"]
          total_sen?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_document_id_owner_id_fkey"
            columns: ["document_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "invoices_session_id_owner_id_fkey"
            columns: ["session_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "repair_sessions"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      maintenance_rules: {
        Row: {
          category_code: string
          created_at: string
          id: string
          interval_km: number | null
          interval_months: number | null
          make: string
          model: string
          notes: string | null
          source_date: string | null
          source_title: string
          source_url: string | null
          updated_at: string
          variant: string | null
          verification_status: Database["public"]["Enums"]["rule_verification"]
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          category_code: string
          created_at?: string
          id?: string
          interval_km?: number | null
          interval_months?: number | null
          make: string
          model: string
          notes?: string | null
          source_date?: string | null
          source_title: string
          source_url?: string | null
          updated_at?: string
          variant?: string | null
          verification_status?: Database["public"]["Enums"]["rule_verification"]
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          category_code?: string
          created_at?: string
          id?: string
          interval_km?: number | null
          interval_months?: number | null
          make?: string
          model?: string
          notes?: string | null
          source_date?: string | null
          source_title?: string
          source_url?: string | null
          updated_at?: string
          variant?: string | null
          verification_status?: Database["public"]["Enums"]["rule_verification"]
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: []
      }
      odometer_readings: {
        Row: {
          created_at: string
          id: string
          km: number
          note: string | null
          observed_at: string
          owner_id: string
          source: Database["public"]["Enums"]["odometer_source"]
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          km: number
          note?: string | null
          observed_at: string
          owner_id: string
          source: Database["public"]["Enums"]["odometer_source"]
          vehicle_id: string
        }
        Update: {
          created_at?: string
          id?: string
          km?: number
          note?: string | null
          observed_at?: string
          owner_id?: string
          source?: Database["public"]["Enums"]["odometer_source"]
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "odometer_readings_vehicle_id_owner_id_fkey"
            columns: ["vehicle_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      operation_requests: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          operation: Database["public"]["Enums"]["operation_kind"]
          owner_id: string
          request_hash: string
          result_entity_id: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key: string
          operation: Database["public"]["Enums"]["operation_kind"]
          owner_id: string
          request_hash: string
          result_entity_id?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          operation?: Database["public"]["Enums"]["operation_kind"]
          owner_id?: string
          request_hash?: string
          result_entity_id?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operation_requests_session_id_owner_id_fkey"
            columns: ["session_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "repair_sessions"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      price_references: {
        Row: {
          amount_sen: number
          category_code: string
          created_at: string
          duplicate_key: string
          evidence_note: string
          id: string
          make: string
          model: string | null
          observed_on: string
          part_brand: string | null
          part_grade: string | null
          part_number: string | null
          quantity: number
          region: string
          reviewer_id: string | null
          scope: Database["public"]["Enums"]["reference_scope"]
          source_group: string
          source_title: string
          source_url: string | null
          status: Database["public"]["Enums"]["reference_status"]
          updated_at: string
          variant: string | null
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          amount_sen: number
          category_code: string
          created_at?: string
          duplicate_key: string
          evidence_note: string
          id?: string
          make: string
          model?: string | null
          observed_on: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity: number
          region: string
          reviewer_id?: string | null
          scope: Database["public"]["Enums"]["reference_scope"]
          source_group: string
          source_title: string
          source_url?: string | null
          status?: Database["public"]["Enums"]["reference_status"]
          updated_at?: string
          variant?: string | null
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          amount_sen?: number
          category_code?: string
          created_at?: string
          duplicate_key?: string
          evidence_note?: string
          id?: string
          make?: string
          model?: string | null
          observed_on?: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity?: number
          region?: string
          reviewer_id?: string | null
          scope?: Database["public"]["Enums"]["reference_scope"]
          source_group?: string
          source_title?: string
          source_url?: string | null
          status?: Database["public"]["Enums"]["reference_status"]
          updated_at?: string
          variant?: string | null
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: []
      }
      quote_analyses: {
        Row: {
          created_at: string
          generated_at: string
          id: string
          input_hash: string
          model: string | null
          owner_id: string
          policy_version: string
          provider: string | null
          quote_id: string
          result_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generated_at?: string
          id?: string
          input_hash: string
          model?: string | null
          owner_id: string
          policy_version: string
          provider?: string | null
          quote_id: string
          result_json: NonNullable<Json>
        }
        Update: {
          created_at?: string
          generated_at?: string
          id?: string
          input_hash?: string
          model?: string | null
          owner_id?: string
          policy_version?: string
          provider?: string | null
          quote_id?: string
          result_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "quote_analyses_quote_id_owner_id_fkey"
            columns: ["quote_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      quote_lines: {
        Row: {
          category_code: string | null
          confidence: number | null
          created_at: string
          id: string
          label: string
          labour_scope: string | null
          line_total_sen: number
          owner_id: string
          part_brand: string | null
          part_grade: string | null
          part_number: string | null
          quantity: number
          quote_id: string
          region: string | null
          source_locator: string | null
          unit_sen: number | null
        }
        ComputedFields: never
        Insert: {
          category_code?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          label: string
          labour_scope?: string | null
          line_total_sen: number
          owner_id: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity: number
          quote_id: string
          region?: string | null
          source_locator?: string | null
          unit_sen?: number | null
        }
        Update: {
          category_code?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          label?: string
          labour_scope?: string | null
          line_total_sen?: number
          owner_id?: string
          part_brand?: string | null
          part_grade?: string | null
          part_number?: string | null
          quantity?: number
          quote_id?: string
          region?: string | null
          source_locator?: string | null
          unit_sen?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_lines_quote_id_owner_id_fkey"
            columns: ["quote_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      quotes: {
        Row: {
          adjustment_sen: number
          created_at: string
          currency: string
          document_id: string | null
          id: string
          owner_id: string
          session_id: string
          source: Database["public"]["Enums"]["quote_source"]
          state: Database["public"]["Enums"]["quote_state"]
          total_sen: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          adjustment_sen?: number
          created_at?: string
          currency?: string
          document_id?: string | null
          id?: string
          owner_id: string
          session_id: string
          source: Database["public"]["Enums"]["quote_source"]
          state?: Database["public"]["Enums"]["quote_state"]
          total_sen: number
          updated_at?: string
          version: number
        }
        Update: {
          adjustment_sen?: number
          created_at?: string
          currency?: string
          document_id?: string | null
          id?: string
          owner_id?: string
          session_id?: string
          source?: Database["public"]["Enums"]["quote_source"]
          state?: Database["public"]["Enums"]["quote_state"]
          total_sen?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_document_id_owner_id_fkey"
            columns: ["document_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "quotes_session_id_owner_id_fkey"
            columns: ["session_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "repair_sessions"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      rate_limit_windows: {
        Row: {
          bucket_key: string
          count: number
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          count?: number
          updated_at?: string
          window_start: string
        }
        Update: {
          bucket_key?: string
          count?: number
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      reconciliations: {
        Row: {
          created_at: string
          id: string
          input_hash: string
          invoice_id: string
          owner_id: string
          result_json: NonNullable<Json>
          reviewed_at: string | null
          reviewed_mappings_json: Json | null
          session_id: string
          snapshot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_hash: string
          invoice_id: string
          owner_id: string
          result_json: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_mappings_json?: Json | null
          session_id: string
          snapshot_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_hash?: string
          invoice_id?: string
          owner_id?: string
          result_json?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_mappings_json?: Json | null
          session_id?: string
          snapshot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reconciliations_invoice_id_owner_id_fkey"
            columns: ["invoice_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "reconciliations_session_id_owner_id_fkey"
            columns: ["session_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "repair_sessions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "reconciliations_snapshot_id_owner_id_fkey"
            columns: ["snapshot_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "approval_snapshots"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      repair_sessions: {
        Row: {
          accepted_quote_id: string | null
          accepted_snapshot_id: string | null
          active_quote_id: string | null
          close_reason: string | null
          created_at: string
          id: string
          owner_id: string
          status: Database["public"]["Enums"]["session_status"]
          title: string
          updated_at: string
          vehicle_id: string
          workshop_label: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_quote_id?: string | null
          accepted_snapshot_id?: string | null
          active_quote_id?: string | null
          close_reason?: string | null
          created_at?: string
          id?: string
          owner_id: string
          status?: Database["public"]["Enums"]["session_status"]
          title: string
          updated_at?: string
          vehicle_id: string
          workshop_label?: string | null
        }
        Update: {
          accepted_quote_id?: string | null
          accepted_snapshot_id?: string | null
          active_quote_id?: string | null
          close_reason?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          status?: Database["public"]["Enums"]["session_status"]
          title?: string
          updated_at?: string
          vehicle_id?: string
          workshop_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "repair_sessions_vehicle_id_owner_id_fkey"
            columns: ["vehicle_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      service_records: {
        Row: {
          category_code: string
          cost_sen: number | null
          created_at: string
          description: string
          document_id: string | null
          id: string
          odometer_km: number | null
          owner_id: string
          part_brand: string | null
          part_number: string | null
          provenance: Database["public"]["Enums"]["service_provenance"]
          service_date: string
          source_invoice_line_id: string | null
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          category_code: string
          cost_sen?: number | null
          created_at?: string
          description: string
          document_id?: string | null
          id?: string
          odometer_km?: number | null
          owner_id: string
          part_brand?: string | null
          part_number?: string | null
          provenance?: Database["public"]["Enums"]["service_provenance"]
          service_date: string
          source_invoice_line_id?: string | null
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          category_code?: string
          cost_sen?: number | null
          created_at?: string
          description?: string
          document_id?: string | null
          id?: string
          odometer_km?: number | null
          owner_id?: string
          part_brand?: string | null
          part_number?: string | null
          provenance?: Database["public"]["Enums"]["service_provenance"]
          service_date?: string
          source_invoice_line_id?: string | null
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_records_document_id_owner_id_fkey"
            columns: ["document_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "service_records_vehicle_id_owner_id_fkey"
            columns: ["vehicle_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      vehicles: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          make: string
          model: string
          owner_id: string
          plate: string | null
          updated_at: string
          variant: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          make: string
          model: string
          owner_id: string
          plate?: string | null
          updated_at?: string
          variant?: string | null
          year: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          make?: string
          model?: string
          owner_id?: string
          plate?: string | null
          updated_at?: string
          variant?: string | null
          year?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: {
          p_bucket: string
          p_limit: number
          p_subject: string
          p_window_minutes: number
        }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
    }
    Enums: {
      document_kind: "quote" | "invoice" | "service_receipt"
      invoice_state: "draft" | "confirmed" | "superseded"
      odometer_source: "manual" | "service"
      operation_kind: "accept" | "close"
      processing_status: "uploaded" | "processing" | "extracted" | "failed"
      quote_source: "manual" | "extracted"
      quote_state: "draft" | "confirmed" | "superseded"
      reference_scope: "parts_only" | "installed" | "labour_only"
      reference_status: "pending" | "eligible" | "rejected"
      rule_verification: "unverified" | "verified" | "rejected"
      service_provenance: "self_reported" | "document_supported"
      session_status:
        | "draft"
        | "quoted"
        | "approved"
        | "in_progress"
        | "work_completed"
        | "reconciled"
        | "closed"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      document_kind: ["quote", "invoice", "service_receipt"],
      invoice_state: ["draft", "confirmed", "superseded"],
      odometer_source: ["manual", "service"],
      operation_kind: ["accept", "close"],
      processing_status: ["uploaded", "processing", "extracted", "failed"],
      quote_source: ["manual", "extracted"],
      quote_state: ["draft", "confirmed", "superseded"],
      reference_scope: ["parts_only", "installed", "labour_only"],
      reference_status: ["pending", "eligible", "rejected"],
      rule_verification: ["unverified", "verified", "rejected"],
      service_provenance: ["self_reported", "document_supported"],
      session_status: [
        "draft",
        "quoted",
        "approved",
        "in_progress",
        "work_completed",
        "reconciled",
        "closed",
        "cancelled",
      ],
    },
  },
} as const
