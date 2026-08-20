export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      analytics_daily_rollups: {
        Row: {
          completions: number
          created_at: string
          date: string
          dimension_type: string
          dimension_value: string
          outbound_clicks: number
          pageviews: number
          revenue: number
          sessions: number
          shares: number
          site_id: string
          updated_at: string
          visitors: number
          workspace_id: string
        }
        Insert: {
          completions?: number
          created_at?: string
          date: string
          dimension_type: string
          dimension_value: string
          outbound_clicks?: number
          pageviews?: number
          revenue?: number
          sessions?: number
          shares?: number
          site_id: string
          updated_at?: string
          visitors?: number
          workspace_id: string
        }
        Update: {
          completions?: number
          created_at?: string
          date?: string
          dimension_type?: string
          dimension_value?: string
          outbound_clicks?: number
          pageviews?: number
          revenue?: number
          sessions?: number
          shares?: number
          site_id?: string
          updated_at?: string
          visitors?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_daily_rollups_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_daily_rollups_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_rollups_site_workspace_fkey"
            columns: ["site_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          anonymous_id: string | null
          country_code: string | null
          created_at: string
          device_type: string | null
          event_id: string
          event_name: string
          id: string
          occurred_at: string
          page_url: string | null
          properties: Json
          received_at: string
          redirect_slug: string | null
          referrer: string | null
          session_id: string | null
          site_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          workspace_id: string
        }
        Insert: {
          anonymous_id?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          event_id: string
          event_name: string
          id?: string
          occurred_at: string
          page_url?: string | null
          properties?: Json
          received_at?: string
          redirect_slug?: string | null
          referrer?: string | null
          session_id?: string | null
          site_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id: string
        }
        Update: {
          anonymous_id?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          event_id?: string
          event_name?: string
          id?: string
          occurred_at?: string
          page_url?: string | null
          properties?: Json
          received_at?: string
          redirect_slug?: string | null
          referrer?: string | null
          session_id?: string | null
          site_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_site_workspace_fkey"
            columns: ["site_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analytics_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_type: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_hash: string | null
          metadata: Json
          request_id: string | null
          workspace_id: string
        }
        Insert: {
          action: string
          actor_type: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_hash?: string | null
          metadata?: Json
          request_id?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          actor_type?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_hash?: string | null
          metadata?: Json
          request_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      redirect_links: {
        Row: {
          active: boolean
          campaign_id: string | null
          content_id: string | null
          created_at: string
          expires_at: string | null
          id: string
          site_id: string
          slug: string
          target_url: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          workspace_id: string
        }
        Insert: {
          active?: boolean
          campaign_id?: string | null
          content_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          site_id: string
          slug: string
          target_url: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id: string
        }
        Update: {
          active?: boolean
          campaign_id?: string | null
          content_id?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          site_id?: string
          slug?: string
          target_url?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redirect_links_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redirect_links_site_workspace_fkey"
            columns: ["site_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "redirect_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          allowed_origins: string[]
          analytics_enabled: boolean
          category: string | null
          created_at: string
          domain: string | null
          id: string
          locale: string
          marketing_enabled: boolean
          metadata: Json
          name: string
          repository_path: string | null
          site_public_key: string
          slug: string
          status: Database["public"]["Enums"]["site_status"]
          timezone: string
          updated_at: string
          vercel_project_id: string | null
          workspace_id: string
        }
        Insert: {
          allowed_origins?: string[]
          analytics_enabled?: boolean
          category?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          locale?: string
          marketing_enabled?: boolean
          metadata?: Json
          name: string
          repository_path?: string | null
          site_public_key: string
          slug: string
          status?: Database["public"]["Enums"]["site_status"]
          timezone?: string
          updated_at?: string
          vercel_project_id?: string | null
          workspace_id: string
        }
        Update: {
          allowed_origins?: string[]
          analytics_enabled?: boolean
          category?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          locale?: string
          marketing_enabled?: boolean
          metadata?: Json
          name?: string
          repository_path?: string | null
          site_public_key?: string
          slug?: string
          status?: Database["public"]["Enums"]["site_status"]
          timezone?: string
          updated_at?: string
          vercel_project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_user_id: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_user_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_user_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_rate_limit: {
        Args: {
          bucket_key: string
          max_count: number
          window_started_at: string
        }
        Returns: boolean
      }
      delete_expired_analytics_events: {
        Args: { retain_days?: number }
        Returns: number
      }
      rollup_analytics_daily: {
        Args: { target_date: string }
        Returns: undefined
      }
    }
    Enums: {
      site_status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED"
      workspace_role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER"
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
    Enums: {
      site_status: ["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"],
      workspace_role: ["OWNER", "ADMIN", "EDITOR", "VIEWER"],
    },
  },
} as const
