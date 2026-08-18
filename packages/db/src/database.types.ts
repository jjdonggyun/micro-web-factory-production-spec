export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          owner_user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          owner_user_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspaces"]["Insert"]>;
        Relationships: [];
      };
      workspace_members: {
        Row: {
          workspace_id: string;
          user_id: string;
          role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";
          created_at: string;
        };
        Insert: {
          workspace_id: string;
          user_id: string;
          role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspace_members"]["Insert"]>;
        Relationships: [];
      };
      sites: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          slug: string;
          domain: string | null;
          category: string | null;
          locale: string;
          timezone: string;
          status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
          site_public_key: string;
          allowed_origins: string[];
          repository_path: string | null;
          vercel_project_id: string | null;
          analytics_enabled: boolean;
          marketing_enabled: boolean;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          slug: string;
          domain?: string | null;
          category?: string | null;
          locale?: string;
          timezone?: string;
          status?: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
          site_public_key: string;
          allowed_origins?: string[];
          repository_path?: string | null;
          vercel_project_id?: string | null;
          analytics_enabled?: boolean;
          marketing_enabled?: boolean;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sites"]["Insert"]>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          workspace_id: string;
          actor_type: string;
          actor_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          request_id: string | null;
          ip_hash: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          actor_type: string;
          actor_user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          request_id?: string | null;
          ip_hash?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
        Relationships: [];
      };
      redirect_links: {
        Row: {
          id: string;
          workspace_id: string;
          site_id: string;
          content_id: string | null;
          campaign_id: string | null;
          slug: string;
          target_url: string;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
          utm_content: string | null;
          active: boolean;
          expires_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          site_id: string;
          content_id?: string | null;
          campaign_id?: string | null;
          slug: string;
          target_url: string;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
          utm_content?: string | null;
          active?: boolean;
          expires_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["redirect_links"]["Insert"]>;
        Relationships: [];
      };
      analytics_events: {
        Row: {
          id: string;
          workspace_id: string;
          site_id: string;
          event_id: string;
          session_id: string | null;
          anonymous_id: string | null;
          event_name: string;
          occurred_at: string;
          received_at: string;
          page_url: string | null;
          referrer: string | null;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
          utm_content: string | null;
          redirect_slug: string | null;
          device_type: string | null;
          country_code: string | null;
          properties: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          site_id: string;
          event_id: string;
          session_id?: string | null;
          anonymous_id?: string | null;
          event_name: string;
          occurred_at: string;
          received_at?: string;
          page_url?: string | null;
          referrer?: string | null;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
          utm_content?: string | null;
          redirect_slug?: string | null;
          device_type?: string | null;
          country_code?: string | null;
          properties?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["analytics_events"]["Insert"]>;
        Relationships: [];
      };
      analytics_daily_rollups: {
        Row: {
          workspace_id: string;
          site_id: string;
          date: string;
          dimension_type: string;
          dimension_value: string;
          visitors: number;
          sessions: number;
          pageviews: number;
          completions: number;
          shares: number;
          outbound_clicks: number;
          revenue: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          workspace_id: string;
          site_id: string;
          date: string;
          dimension_type: string;
          dimension_value: string;
          visitors?: number;
          sessions?: number;
          pageviews?: number;
          completions?: number;
          shares?: number;
          outbound_clicks?: number;
          revenue?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["analytics_daily_rollups"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Enums: {
      workspace_role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";
      site_status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
    };
    Functions: {
      consume_rate_limit: {
        Args: {
          bucket_key: string;
          window_started_at: string;
          max_count: number;
        };
        Returns: boolean;
      };
      rollup_analytics_daily: {
        Args: {
          target_date: string;
        };
        Returns: undefined;
      };
      delete_expired_analytics_events: {
        Args: {
          retain_days?: number;
        };
        Returns: number;
      };
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
