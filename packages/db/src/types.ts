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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          created_at: string
          dms_sent_count: number | null
          id: string
          ig_account_id: string
          reply_link: string | null
          reply_message: string
          status: string
          trigger_keyword: string
          trigger_post_id: string
          trigger_post_permalink: string | null
          trigger_post_thumbnail_url: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dms_sent_count?: number | null
          id?: string
          ig_account_id: string
          reply_link?: string | null
          reply_message: string
          status?: string
          trigger_keyword: string
          trigger_post_id: string
          trigger_post_permalink?: string | null
          trigger_post_thumbnail_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dms_sent_count?: number | null
          id?: string
          ig_account_id?: string
          reply_link?: string | null
          reply_message?: string
          status?: string
          trigger_keyword?: string
          trigger_post_id?: string
          trigger_post_permalink?: string | null
          trigger_post_thumbnail_url?: string | null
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
        }
        Insert: {
          connected_at?: string
          connection_status?: string
          id?: string
          ig_business_account_id: string
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          connection_status?: string
          id?: string
          ig_business_account_id?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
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
          account_id: string
          access_token: string
          updated_at: string
        }
        Insert: {
          account_id: string
          access_token: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          access_token?: string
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
      subscriptions: {
        Row: {
          created_at: string
          custom_plan_name: string | null
          dms_sent_this_month: number | null
          dodo_customer_id: string | null
          dodo_subscription_id: string | null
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
          dodo_customer_id?: string | null
          dodo_subscription_id?: string | null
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
          dodo_customer_id?: string | null
          dodo_subscription_id?: string | null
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
      plan_configs: {
        Row: {
          id: string
          name: string
          max_campaigns: number | null
          max_sends_per_month: number | null
          price_inr: number
          price_usd: number
          discount_percent: number
          features: Json | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          name: string
          max_campaigns?: number | null
          max_sends_per_month?: number | null
          price_inr: number
          price_usd: number
          discount_percent?: number
          features?: Json | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          max_campaigns?: number | null
          max_sends_per_month?: number | null
          price_inr?: number
          price_usd?: number
          discount_percent?: number
          features?: Json | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          key: string
          value: Json
          description: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          key: string
          value: Json
          description?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          key?: string
          value?: Json
          description?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bulk_update_campaign_stats: {
        Args: {
          campaign_updates: Json
        }
        Returns: undefined
      }
      bulk_update_subscription_stats: {
        Args: {
          subscription_updates: Json
        }
        Returns: undefined
      }
      create_campaign_atomic: {
        Args: {
          p_user_id: string
          p_ig_account_id: string
          p_trigger_post_id: string
          p_trigger_post_permalink?: string | null
          p_trigger_post_thumbnail_url?: string | null
          p_trigger_keyword: string
          p_reply_message: string
          p_reply_link?: string | null
        }
        Returns: string
      }
      sum_monthly_dms: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
