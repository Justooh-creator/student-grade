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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      announcement_dismissals: {
        Row: {
          announcement_id: string
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          revision: number
          user_id?: string
        }
        Update: {
          announcement_id?: string
          revision?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_dismissals_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "developer_announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      app_feedback: {
        Row: {
          category: string
          created_at: string
          id: string
          message: string
          phone: string
          school_name: string
          sender_name: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          message: string
          phone?: string
          school_name?: string
          sender_name?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          message?: string
          phone?: string
          school_name?: string
          sender_name?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      app_incidents: {
        Row: {
          alerted_at: string | null
          detail: string | null
          device: string | null
          fingerprint: string
          first_seen: string
          id: string
          kind: string
          last_seen: string
          message: string
          occurrences: number
          resolved_at: string | null
          route: string | null
          school_id: string | null
          severity: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          detail?: string | null
          device?: string | null
          fingerprint: string
          first_seen?: string
          id?: string
          kind: string
          last_seen?: string
          message: string
          occurrences?: number
          resolved_at?: string | null
          route?: string | null
          school_id?: string | null
          severity: string
          user_id?: string | null
        }
        Update: {
          alerted_at?: string | null
          detail?: string | null
          device?: string | null
          fingerprint?: string
          first_seen?: string
          id?: string
          kind?: string
          last_seen?: string
          message?: string
          occurrences?: number
          resolved_at?: string | null
          route?: string | null
          school_id?: string | null
          severity?: string
          user_id?: string | null
        }
        Relationships: []
      }
      attendance_early_learners: {
        Row: {
          admission_no: string
          class_id: string
          created_at: string
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          admission_no?: string
          class_id: string
          created_at?: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          admission_no?: string
          class_id?: string
          created_at?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_early_learners_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_trials: {
        Row: {
          school_id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          school_id: string
          started_at?: string
        }
        Update: {
          school_id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_trials_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_runs: {
        Row: {
          created: number
          failed: number
          id: string
          note: string | null
          ran_at: string
          schools: number
          unchanged: number
        }
        ComputedFields: never
        Insert: {
          created?: number
          failed?: number
          id?: string
          note?: string | null
          ran_at?: string
          schools?: number
          unchanged?: number
        }
        Update: {
          created?: number
          failed?: number
          id?: string
          note?: string | null
          ran_at?: string
          schools?: number
          unchanged?: number
        }
        Relationships: []
      }
      daily_attendance: {
        Row: {
          attendance_date: string
          class_id: string
          entries: NonNullable<Json>
          id: string
          recorded_by: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          class_id: string
          entries?: NonNullable<Json>
          id?: string
          recorded_by: string
          school_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          class_id?: string
          entries?: NonNullable<Json>
          id?: string
          recorded_by?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_attendance_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_announcements: {
        Row: {
          active: boolean
          audience: string
          body: string
          created_at: string
          created_by: string
          id: string
          kind: string
          revision: number
          school_id: string | null
          title: string
          updated_at: string
          whatsapp_phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string
          body: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          revision?: number
          school_id?: string | null
          title: string
          updated_at?: string
          whatsapp_phone?: string
        }
        Update: {
          active?: boolean
          audience?: string
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          revision?: number
          school_id?: string | null
          title?: string
          updated_at?: string
          whatsapp_phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "developer_announcements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_roster_acks: {
        Row: {
          acked_at: string
          roster_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acked_at?: string
          roster_id: string
          user_id: string
        }
        Update: {
          acked_at?: string
          roster_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duty_roster_acks_roster_id_fkey"
            columns: ["roster_id"]
            isOneToOne: false
            referencedRelation: "duty_rosters"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_roster_drafts: {
        Row: {
          plan: NonNullable<Json>
          school_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          plan?: NonNullable<Json>
          school_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          plan?: NonNullable<Json>
          school_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "duty_roster_drafts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      duty_rosters: {
        Row: {
          created_at: string
          created_by: string
          entries: NonNullable<Json>
          id: string
          notes: string
          school_id: string
          updated_at: string
          week_number: number | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          entries?: NonNullable<Json>
          id?: string
          notes?: string
          school_id: string
          updated_at?: string
          week_number?: number | null
          week_start: string
        }
        Update: {
          created_at?: string
          created_by?: string
          entries?: NonNullable<Json>
          id?: string
          notes?: string
          school_id?: string
          updated_at?: string
          week_number?: number | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "duty_rosters_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_items: {
        Row: {
          created_at: string
          daily_rate: number
          default_on: boolean
          id: string
          name: string
          school_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_rate?: number
          default_on?: boolean
          id?: string
          name: string
          school_id: string
          sort?: number
        }
        Update: {
          created_at?: string
          daily_rate?: number
          default_on?: boolean
          id?: string
          name?: string
          school_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_items_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          amount: number
          created_at: string
          fee_id: string
          id: string
          kind: string
          learner_id: string
          method: string
          paid_on: string
          recorded_by: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          fee_id: string
          id?: string
          kind: string
          learner_id: string
          method?: string
          paid_on?: string
          recorded_by?: string
          school_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee_id?: string
          id?: string
          kind?: string
          learner_id?: string
          method?: string
          paid_on?: string
          recorded_by?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_fee_id_fkey"
            columns: ["fee_id"]
            isOneToOne: false
            referencedRelation: "fee_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_payments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_codes: {
        Row: {
          code: string
          created_at: string
          days: number
          id: string
          kind: string
          redeemed_at: string | null
          redeemed_by: string | null
          redeemed_school: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          days?: number
          id?: string
          kind?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          redeemed_school?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          days?: number
          id?: string
          kind?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          redeemed_school?: string | null
        }
        Relationships: []
      }
      learner_fee_profiles: {
        Row: {
          enrolled: NonNullable<Json>
          learner_id: string
          parent_phone: string
          rate_overrides: NonNullable<Json>
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enrolled?: NonNullable<Json>
          learner_id: string
          parent_phone?: string
          rate_overrides?: NonNullable<Json>
          school_id: string
          updated_at?: string
        }
        Update: {
          enrolled?: NonNullable<Json>
          learner_id?: string
          parent_phone?: string
          rate_overrides?: NonNullable<Json>
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_fee_profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_pesewas: number
          created_at: string
          currency: string
          id: string
          plan: string
          reference: string
          school_id: string | null
          scope: string
          status: string
          terms: number
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_pesewas: number
          created_at?: string
          currency?: string
          id?: string
          plan: string
          reference: string
          school_id?: string | null
          scope: string
          status?: string
          terms: number
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_pesewas?: number
          created_at?: string
          currency?: string
          id?: string
          plan?: string
          reference?: string
          school_id?: string | null
          scope?: string
          status?: string
          terms?: number
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      pioneer_schools: {
        Row: {
          academic_year: string
          granted_at: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string
          granted_at?: string
          school_id: string
        }
        Update: {
          academic_year?: string
          granted_at?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pioneer_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          email?: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          school_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth?: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh?: string
          school_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          school_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      record_shares: {
        Row: {
          class_id: string
          id: string
          payload: NonNullable<Json>
          recipient_id: string
          sender_id: string
          sender_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          payload?: NonNullable<Json>
          recipient_id: string
          sender_id: string
          sender_name?: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          id?: string
          payload?: NonNullable<Json>
          recipient_id?: string
          sender_id?: string
          sender_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      school_backups: {
        Row: {
          academic_year: string
          bytes: number
          checksum: string
          id: string
          learners: number
          payload: NonNullable<Json>
          school_id: string
          school_name: string
          taken_at: string
          term: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string
          bytes?: number
          checksum: string
          id?: string
          learners?: number
          payload: NonNullable<Json>
          school_id: string
          school_name?: string
          taken_at?: string
          term?: string
        }
        Update: {
          academic_year?: string
          bytes?: number
          checksum?: string
          id?: string
          learners?: number
          payload?: NonNullable<Json>
          school_id?: string
          school_name?: string
          taken_at?: string
          term?: string
        }
        Relationships: []
      }
      school_fee_settings: {
        Row: {
          momo_name: string
          momo_network: string
          momo_number: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          momo_name?: string
          momo_network?: string
          momo_number?: string
          school_id: string
        }
        Update: {
          momo_name?: string
          momo_network?: string
          momo_number?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_fee_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_members: {
        Row: {
          created_at: string
          id: string
          role: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_removed_members: {
        Row: {
          removed_at: string
          removed_by: string | null
          school_id: string
          teacher_email: string
          teacher_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          removed_at?: string
          removed_by?: string | null
          school_id: string
          teacher_email?: string
          teacher_name?: string
          user_id: string
        }
        Update: {
          removed_at?: string
          removed_by?: string | null
          school_id?: string
          teacher_email?: string
          teacher_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_removed_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_students: {
        Row: {
          class_id: string
          data: NonNullable<Json>
          id: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          data?: NonNullable<Json>
          id: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          class_id?: string
          data?: NonNullable<Json>
          id?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_sync_conflicts: {
        Row: {
          base_value: NonNullable<Json>
          cloud_value: NonNullable<Json>
          id: string
          local_value: NonNullable<Json>
          path: string[]
          raised_at: string
          raised_by: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          base_value?: NonNullable<Json>
          cloud_value?: NonNullable<Json>
          id?: string
          local_value?: NonNullable<Json>
          path?: string[]
          raised_at?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_id: string
        }
        Update: {
          base_value?: NonNullable<Json>
          cloud_value?: NonNullable<Json>
          id?: string
          local_value?: NonNullable<Json>
          path?: string[]
          raised_at?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_sync_conflicts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          created_by: string
          details: NonNullable<Json>
          first_printed_at: string | null
          id: string
          join_code: string
          license_expires_at: string | null
          license_permanent: boolean
          license_terms: number | null
          name: string
          print_term_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_by: string
          details?: NonNullable<Json>
          first_printed_at?: string | null
          id?: string
          join_code: string
          license_expires_at?: string | null
          license_permanent?: boolean
          license_terms?: number | null
          name?: string
          print_term_key?: string | null
          updated_at?: string
        }
        Update: {
          created_by?: string
          details?: NonNullable<Json>
          first_printed_at?: string | null
          id?: string
          join_code?: string
          license_expires_at?: string | null
          license_permanent?: boolean
          license_terms?: number | null
          name?: string
          print_term_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      spip_budgets: {
        Row: {
          academic_year: string
          amount: number
          category: string
          school_id: string
          term: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          amount?: number
          category: string
          school_id: string
          term: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          amount?: number
          category?: string
          school_id?: string
          term?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spip_budgets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      spip_entries: {
        Row: {
          academic_year: string
          amount: number
          category: string
          created_at: string
          created_by: string
          description: string
          entry_date: string
          id: string
          kind: string
          payee: string
          pv_no: string
          receipt_ref: string
          school_id: string
          term: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          amount: number
          category?: string
          created_at?: string
          created_by?: string
          description: string
          entry_date: string
          id?: string
          kind: string
          payee?: string
          pv_no?: string
          receipt_ref?: string
          school_id: string
          term: string
        }
        Update: {
          academic_year?: string
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          entry_date?: string
          id?: string
          kind?: string
          payee?: string
          pv_no?: string
          receipt_ref?: string
          school_id?: string
          term?: string
        }
        Relationships: [
          {
            foreignKeyName: "spip_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      spip_plans: {
        Row: {
          academic_year: string
          rate_per_learner: number
          school_id: string
          siso_name: string
          smc_chair: string
          term: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          rate_per_learner?: number
          school_id: string
          siso_name?: string
          smc_chair?: string
          term: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          rate_per_learner?: number
          school_id?: string
          siso_name?: string
          smc_chair?: string
          term?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spip_plans_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_join_notice_reads: {
        Row: {
          notice_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notice_id: string
          user_id: string
        }
        Update: {
          notice_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_join_notice_reads_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "staff_join_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_join_notices: {
        Row: {
          created_at: string
          id: string
          push_claimed_at: string | null
          push_sent_at: string | null
          school_id: string
          teacher_id: string
          teacher_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          push_claimed_at?: string | null
          push_sent_at?: string | null
          school_id: string
          teacher_id: string
          teacher_name: string
        }
        Update: {
          created_at?: string
          id?: string
          push_claimed_at?: string | null
          push_sent_at?: string | null
          school_id?: string
          teacher_id?: string
          teacher_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_join_notices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_notice_reads: {
        Row: {
          notice_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notice_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          notice_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_notice_reads_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "staff_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_notices: {
        Row: {
          agenda: string
          created_at: string
          created_by: string
          id: string
          meeting_date: string
          meeting_time: string
          notes: string
          school_id: string
          sender_name: string
          title: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          agenda?: string
          created_at?: string
          created_by: string
          id?: string
          meeting_date?: string
          meeting_time?: string
          notes?: string
          school_id: string
          sender_name?: string
          title?: string
          venue?: string
        }
        Update: {
          agenda?: string
          created_at?: string
          created_by?: string
          id?: string
          meeting_date?: string
          meeting_time?: string
          notes?: string
          school_id?: string
          sender_name?: string
          title?: string
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_notices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      student_deletions: {
        Row: {
          class_id: string
          data: Json | null
          deleted_at: string
          deleted_by: string | null
          deleted_by_email: string
          deleted_by_name: string
          head_hidden_at: string | null
          id: string
          restored_at: string | null
          restored_by: string | null
          restored_by_name: string | null
          school_id: string
          school_name: string
          student_id: string
          student_name: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string
          data?: Json | null
          deleted_at?: string
          deleted_by?: string | null
          deleted_by_email?: string
          deleted_by_name?: string
          head_hidden_at?: string | null
          id?: string
          restored_at?: string | null
          restored_by?: string | null
          restored_by_name?: string | null
          school_id: string
          school_name?: string
          student_id: string
          student_name?: string
        }
        Update: {
          class_id?: string
          data?: Json | null
          deleted_at?: string
          deleted_by?: string | null
          deleted_by_email?: string
          deleted_by_name?: string
          head_hidden_at?: string | null
          id?: string
          restored_at?: string | null
          restored_by?: string | null
          restored_by_name?: string | null
          school_id?: string
          school_name?: string
          student_id?: string
          student_name?: string
        }
        Relationships: []
      }
      student_sync_conflicts: {
        Row: {
          base_value: NonNullable<Json>
          cloud_value: NonNullable<Json>
          id: string
          kind: string
          local_value: NonNullable<Json>
          path: string[]
          raised_at: string
          raised_by: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          school_id: string
          student_id: string
          student_name: string
        }
        ComputedFields: never
        Insert: {
          base_value?: NonNullable<Json>
          cloud_value?: NonNullable<Json>
          id?: string
          kind?: string
          local_value?: NonNullable<Json>
          path?: string[]
          raised_at?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_id: string
          student_id: string
          student_name?: string
        }
        Update: {
          base_value?: NonNullable<Json>
          cloud_value?: NonNullable<Json>
          id?: string
          kind?: string
          local_value?: NonNullable<Json>
          path?: string[]
          raised_at?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          school_id?: string
          student_id?: string
          student_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_sync_conflicts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_licenses: {
        Row: {
          expires_at: string | null
          first_printed_at: string | null
          license_terms: number | null
          locked_class_id: string | null
          permanent: boolean
          print_term_key: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string | null
          first_printed_at?: string | null
          license_terms?: number | null
          locked_class_id?: string | null
          permanent?: boolean
          print_term_key?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string | null
          first_printed_at?: string | null
          license_terms?: number | null
          locked_class_id?: string | null
          permanent?: boolean
          print_term_key?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      announcement_matches_user: {
        Args: { _audience: string; _school: string; _user: string }
        Returns: boolean
      }
      attendance_access: { Args: { _school: string }; Returns: Json }
      build_school_backup: { Args: { _school: string }; Returns: Json }
      can_delete_student: {
        Args: { _class: string; _school: string }
        Returns: boolean
      }
      can_edit_attendance: {
        Args: { _class: string; _school: string }
        Returns: boolean
      }
      claim_staff_join_push: {
        Args: { _notice: string }
        Returns: {
          created_at: string
          id: string
          push_claimed_at: string | null
          push_sent_at: string | null
          school_id: string
          teacher_id: string
          teacher_name: string
        }[]
        SetofOptions: {
          from: "*"
          to: "staff_join_notices"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_school: {
        Args: { _name: string }
        Returns: {
          created_by: string
          details: NonNullable<Json>
          first_printed_at: string | null
          id: string
          join_code: string
          license_expires_at: string | null
          license_permanent: boolean
          license_terms: number | null
          name: string
          print_term_key: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "schools"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dev_announcement_push_targets: {
        Args: { _after?: string; _announcement: string }
        Returns: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          school_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "push_subscriptions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      dev_confirm_user: { Args: { _user: string }; Returns: undefined }
      dev_deleted_students: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_id: string
          deleted_at: string
          deleted_by_email: string
          deleted_by_name: string
          id: string
          restored_at: string
          restored_by_name: string
          school_id: string
          school_name: string
          student_id: string
          student_name: string
        }[]
      }
      dev_health_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      dev_list_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_printed_at: string
          id: string
          join_code: string
          learner_count: number
          license_expires_at: string
          license_permanent: boolean
          license_terms: number
          name: string
          print_term_key: string
          teacher_count: number
        }[]
      }
      dev_lock_school_term: {
        Args: { _school: string; _term_key: string }
        Returns: undefined
      }
      dev_pulse_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      dev_registration_list:
        | { Args: { _offset?: number; _search?: string }; Returns: Json }
        | {
            Args: { _filter?: string; _offset?: number; _search?: string }
            Returns: Json
          }
      dev_resolve_incidents: { Args: { _ids: string[] }; Returns: number }
      dev_run_backups: { Args: Record<PropertyKey, never>; Returns: Json }
      dev_set_school_license: {
        Args: { _action: string; _school: string }
        Returns: undefined
      }
      dev_set_school_pioneer: {
        Args: { _on: boolean; _school: string }
        Returns: undefined
      }
      dev_unverified_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          display_name: string
          email: string
          id: string
        }[]
      }
      empty_student_bin: { Args: { _school?: string }; Returns: number }
      ensure_default_fees: { Args: { _school: string }; Returns: undefined }
      fee_admin_ok: { Args: { _school: string }; Returns: boolean }
      get_my_license: { Args: Record<PropertyKey, never>; Returns: Json }
      health_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      invite_matches_my_school: { Args: { _code: string }; Returns: boolean }
      invite_school_name: { Args: { _code: string }; Returns: string }
      is_developer: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_school_admin: { Args: { _school: string }; Returns: boolean }
      is_school_member: { Args: { _school: string }; Returns: boolean }
      join_school: { Args: { _code: string }; Returns: string }
      jsonb_set_deep: {
        Args: { _path: string[]; _target: Json; _value: Json }
        Returns: Json
      }
      latest_my_staff_join_notice: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      list_deleted_students: {
        Args: { _school: string }
        Returns: {
          class_id: string
          deleted_at: string
          deleted_by_email: string
          deleted_by_name: string
          id: string
          restored_at: string
          restored_by_name: string
          student_id: string
          student_name: string
        }[]
      }
      list_my_announcements: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          audience: string
          body: string
          created_at: string
          created_by: string
          id: string
          kind: string
          revision: number
          school_id: string | null
          title: string
          updated_at: string
          whatsapp_phone: string
        }[]
        SetofOptions: {
          from: "*"
          to: "developer_announcements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      merge_head_school_ops: {
        Args: { _details: Json; _ops: Json }
        Returns: Json
      }
      merge_school_ops: { Args: { _details: Json; _ops: Json }; Returns: Json }
      merge_student_ops: { Args: { _data: Json; _ops: Json }; Returns: Json }
      print_window_closed: {
        Args: { _first: string; _key: string; _terms: number }
        Returns: boolean
      }
      readmit_member: {
        Args: { _school: string; _user: string }
        Returns: undefined
      }
      recalc_cat_entry: { Args: { _e: Json }; Returns: Json }
      record_print: { Args: { _term_key: string }; Returns: Json }
      record_print_class: {
        Args: { _class_id: string; _term_key: string }
        Returns: Json
      }
      redeem_code: { Args: { _code: string }; Returns: Json }
      regenerate_join_code: { Args: { _school: string }; Returns: string }
      register_device_push: {
        Args: { _auth: string; _endpoint: string; _p256dh: string }
        Returns: undefined
      }
      remove_member: { Args: { _member: string }; Returns: undefined }
      report_incident: {
        Args: {
          _detail?: string
          _device?: string
          _kind: string
          _message: string
          _route?: string
        }
        Returns: Json
      }
      restore_deleted_student: { Args: { _id: string }; Returns: Json }
      run_school_backups: { Args: Record<PropertyKey, never>; Returns: Json }
      save_daily_attendance: {
        Args: {
          _class: string
          _date: string
          _present_ids: string[]
          _school: string
        }
        Returns: {
          attendance_date: string
          class_id: string
          entries: NonNullable<Json>
          id: string
          recorded_by: string
          school_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_attendance"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_daily_attendance_fees: {
        Args: {
          _class: string
          _date: string
          _present_ids: string[]
          _school: string
          _unpaid_ids: string[]
        }
        Returns: {
          attendance_date: string
          class_id: string
          entries: NonNullable<Json>
          id: string
          recorded_by: string
          school_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_attendance"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      school_invite_code: { Args: { _school: string }; Returns: string }
      set_member_role: {
        Args: { _member: string; _role: string }
        Returns: undefined
      }
      shares_school_with: { Args: { _other: string }; Returns: boolean }
      switch_school_term: {
        Args: { _school: string; _term: string; _year: string }
        Returns: Json
      }
      sync_norm: { Args: { _v: Json }; Returns: Json }
      sync_school_changes: {
        Args: { _ops: Json; _school: string }
        Returns: Json
      }
      sync_student_changes: {
        Args: { _changes: Json; _school: string }
        Returns: Json
      }
      term_has_work: { Args: { _r: Json }; Returns: boolean }
      term_order: { Args: { _key: string }; Returns: number }
      term_pesewas: { Args: { _v: string }; Returns: number }
      term_rolled_fees: { Args: { _f: Json }; Returns: Json }
      term_swap_student: {
        Args: {
          _data: Json
          _discard: boolean
          _forward: boolean
          _new: string
          _old: string
        }
        Returns: Json
      }
      valid_fee_rate_overrides: { Args: { _rates: Json }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
