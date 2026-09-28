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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          created_at: string
          dms_sent_count: number | null
          follow_gate_enabled: boolean
          follow_gate_message: string | null
          id: string
          ig_account_id: string
          lead_ask_name: boolean
          lead_capture_enabled: boolean
          lead_capture_field: string
          lead_prompt_message: string | null
          lead_success_message: string | null
          leads_count: number
          match_all_comments: boolean
          name: string
          public_reply_enabled: boolean
          reply_link: string | null
          reply_message: string
          status: string
          trigger_keyword: string
          trigger_post_id: string
          trigger_post_permalink: string | null
          trigger_post_thumbnail_url: string | null
          trigger_type: 'post' | 'story' | 'all_stories' | 'story_mention'
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dms_sent_count?: number | null
          follow_gate_enabled?: boolean
          follow_gate_message?: string | null
          id?: string
          ig_account_id: string
          lead_ask_name?: boolean
          lead_capture_enabled?: boolean
          lead_capture_field?: string
          lead_prompt_message?: string | null
          lead_success_message?: string | null
          leads_count?: number
          match_all_comments?: boolean
          name: string
          public_reply_enabled?: boolean
          reply_link?: string | null
          reply_message: string
          status?: string
          trigger_keyword: string
          trigger_post_id: string
          trigger_post_permalink?: string | null
          trigger_post_thumbnail_url?: string | null
          trigger_type?: 'post' | 'story' | 'all_stories' | 'story_mention'
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dms_sent_count?: number | null
          follow_gate_enabled?: boolean
          follow_gate_message?: string | null
          id?: string
          ig_account_id?: string
          lead_ask_name?: boolean
          lead_capture_enabled?: boolean
          lead_capture_field?: string
          lead_prompt_message?: string | null
          lead_success_message?: string | null
          leads_count?: number
          match_all_comments?: boolean
          name?: string
          public_reply_enabled?: boolean
          reply_link?: string | null
          reply_message?: string
          status?: string
          trigger_keyword?: string
          trigger_post_id?: string
          trigger_post_permalink?: string | null
          trigger_post_thumbnail_url?: string | null
          trigger_type?: 'post' | 'story' | 'all_stories' | 'story_mention'
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_ig_account_id_fkey"
            columns: ["ig_account_id"]
            isOneToOne: false
            referencedRelation: "instagram_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      data_deletion_requests: {
        Row: {
          confirmation_code: string
          id: string
          meta_user_id: string
          processed_at: string | null
          requested_at: string
          status: string
          updated_at: string
        }
        Insert: {
          confirmation_code?: string
          id?: string
          meta_user_id: string
          processed_at?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          confirmation_code?: string
          id?: string
          meta_user_id?: string
          processed_at?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      dead_letters: {
        Row: {
          created_at: string
          error: string | null
          id: string
          payload: Json
          queue_name: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          payload: Json
          queue_name: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          payload?: Json
          queue_name?: string
        }
        Relationships: []
      }
      instagram_accounts: {
        Row: {
          connected_at: string
          connection_status: string
          id: string
          ig_business_account_id: string
          token_expires_at: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          connected_at?: string
          connection_status?: string
          id?: string
          ig_business_account_id: string
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          connected_at?: string
          connection_status?: string
          id?: string
          ig_business_account_id?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instagram_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_tokens: {
        Row: {
          access_token: string
          account_id: string
          updated_at: string
        }
        Insert: {
          access_token: string
          account_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          account_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instagram_tokens_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: true
            referencedRelation: "instagram_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      interaction_sessions: {
        Row: {
          campaign_id: string
          collected_data: Json
          created_at: string
          current_step: string
          expires_at: string
          id: string
          recipient_ig_scoped_id: string
          retry_count: number
          session_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          campaign_id: string
          collected_data?: Json
          created_at?: string
          current_step: string
          expires_at: string
          id?: string
          recipient_ig_scoped_id: string
          retry_count?: number
          session_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          collected_data?: Json
          created_at?: string
          current_step?: string
          expires_at?: string
          id?: string
          recipient_ig_scoped_id?: string
          retry_count?: number
          session_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interaction_sessions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaction_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          campaign_id: string | null
          campaign_name: string | null
          captured_at: string
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          ig_account_id: string | null
          ig_username: string | null
          metadata: Json | null
          phone: string | null
          recipient_ig_scoped_id: string
          status: string
          user_id: string
        }
        Insert: {
          campaign_id?: string | null
          campaign_name?: string | null
          captured_at?: string
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          ig_account_id?: string | null
          ig_username?: string | null
          metadata?: Json | null
          phone?: string | null
          recipient_ig_scoped_id: string
          status?: string
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          campaign_name?: string | null
          captured_at?: string
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          ig_account_id?: string | null
          ig_username?: string | null
          metadata?: Json | null
          phone?: string | null
          recipient_ig_scoped_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_ig_account_id_fkey"
            columns: ["ig_account_id"]
            isOneToOne: false
            referencedRelation: "instagram_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      message_log: {
        Row: {
          campaign_id: string
          comment_id: string
          id: string
          meta_error: string | null
          recipient_ig_scoped_id: string
          sent_at: string
          status: string
          user_id: string
        }
        Insert: {
          campaign_id: string
          comment_id: string
          id?: string
          meta_error?: string | null
          recipient_ig_scoped_id: string
          sent_at?: string
          status: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          comment_id?: string
          id?: string
          meta_error?: string | null
          recipient_ig_scoped_id?: string
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_log_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          order_id: string
          payment_id: string | null
          payment_method: string | null
          provider: string
          raw_payload: Json | null
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          order_id: string
          payment_id?: string | null
          payment_method?: string | null
          provider: string
          raw_payload?: Json | null
          status: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          order_id?: string
          payment_id?: string | null
          payment_method?: string | null
          provider?: string
          raw_payload?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_configs: {
        Row: {
          branding_text: string | null
          discount_percent: number
          features: Json
          has_branding: boolean
          id: string
          is_active: boolean
          max_campaigns: number | null
          max_ig_accounts: number | null
          max_sends_per_month: number | null
          name: string
          price_inr: number
          price_usd: number
          updated_at: string
        }
        Insert: {
          branding_text?: string | null
          discount_percent?: number
          features?: Json
          has_branding?: boolean
          id: string
          is_active?: boolean
          max_campaigns?: number | null
          max_ig_accounts?: number | null
          max_sends_per_month?: number | null
          name: string
          price_inr?: number
          price_usd?: number
          updated_at?: string
        }
        Update: {
          branding_text?: string | null
          discount_percent?: number
          features?: Json
          has_branding?: boolean
          id?: string
          is_active?: boolean
          max_campaigns?: number | null
          max_ig_accounts?: number | null
          max_sends_per_month?: number | null
          name?: string
          price_inr?: number
          price_usd?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          custom_plan_name: string | null
          dms_sent_this_month: number | null
          id: string
          last_payment_at: string | null
          max_campaigns: number | null
          max_sends_per_month: number | null
          payment_provider: string | null
          plan: string
          provider_customer_id: string | null
          provider_order_id: string | null
          provider_payment_id: string | null
          raw_status: string | null
          renews_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          custom_plan_name?: string | null
          dms_sent_this_month?: number | null
          id?: string
          last_payment_at?: string | null
          max_campaigns?: number | null
          max_sends_per_month?: number | null
          payment_provider?: string | null
          plan?: string
          provider_customer_id?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          raw_status?: string | null
          renews_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          custom_plan_name?: string | null
          dms_sent_this_month?: number | null
          id?: string
          last_payment_at?: string | null
          max_campaigns?: number | null
          max_sends_per_month?: number | null
          payment_provider?: string | null
          plan?: string
          provider_customer_id?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          raw_status?: string | null
          renews_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          external_id: string
          id: string
          processed_at: string | null
          received_at: string
          source: string
        }
        Insert: {
          external_id: string
          id?: string
          processed_at?: string | null
          received_at?: string
          source: string
        }
        Update: {
          external_id?: string
          id?: string
          processed_at?: string | null
          received_at?: string
          source?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bulk_update_campaign_leads: {
        Args: { campaign_updates: Json }
        Returns: undefined
      }
      bulk_update_campaign_stats: {
        Args: { campaign_updates: Json }
        Returns: undefined
      }
      bulk_update_subscription_stats: {
        Args: { subscription_updates: Json }
        Returns: undefined
      }
      create_campaign_atomic: {
        Args: {
          p_follow_gate_enabled?: boolean | null
          p_follow_gate_message?: string | null
          p_ig_account_id: string
          p_lead_ask_name?: boolean | null
          p_lead_capture_enabled?: boolean | null
          p_lead_capture_field?: string | null
          p_lead_prompt_message?: string | null
          p_lead_success_message?: string | null
          p_match_all_comments?: boolean | null
          p_name: string
          p_public_reply_enabled?: boolean | null
          p_reply_link?: string | null
          p_reply_message?: string | null
          p_trigger_keyword?: string | null
          p_trigger_post_id: string
          p_trigger_post_permalink?: string | null
          p_trigger_post_thumbnail_url?: string | null
          p_trigger_type?: string | null
          p_user_id: string
        }
        Returns: string
      }
      effective_max_campaigns: { Args: { p_user_id: string }; Returns: number }
      sum_monthly_dms: { Args: never; Returns: number }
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
