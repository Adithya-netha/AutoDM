// packages/shared/src/instagram-client.ts
// Instagram Graph API client
// Spec reference: §7.1, §15.1

export interface InstagramClientEnv {
  META_APP_ID: string;
  META_APP_SECRET: string;
  INSTAGRAM_API_VERSION: string; // e.g. "v24.0"
}

export interface TokenResult {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

export interface InstagramBusinessProfile {
  igBusinessAccountId: string;
  pageId: string;
  username?: string;
}

export interface MediaItem {
  id: string;
  caption?: string;
  media_type: string;
  thumbnail_url?: string;
  permalink?: string;
}

export interface SendPrivateReplyResult {
  ok: boolean;
  id?: string;
  error?: string;
  code?: number;
}

export interface InstagramClient {
  exchangeCodeForShortLivedToken(code: string, redirectUri: string): Promise<TokenResult>;
  exchangeForLongLivedToken(shortLivedToken: string): Promise<TokenResult>;
  getInstagramBusinessProfile(accessToken: string): Promise<InstagramBusinessProfile>;
  listRecentMedia(accessToken: string, igBusinessAccountId: string, limit?: number): Promise<MediaItem[]>;
  sendPrivateReply(params: { accessToken: string; commentId: string; message: string }): Promise<SendPrivateReplyResult>;
}

export function createInstagramClient(env: InstagramClientEnv): InstagramClient {
  const baseUrl = `https://graph.facebook.com/${env.INSTAGRAM_API_VERSION}`;

  async function fetchGraph<T>(path: string, options?: RequestInit): Promise<T> {
    const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
    const response = await fetch(url, options);
    
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const errorMsg = errorBody.error?.message || `HTTP ${response.status} ${response.statusText}`;
      const code = errorBody.error?.code;
      throw new Error(`Graph API Error: ${errorMsg} (Code: ${code})`);
    }
    
    return response.json() as Promise<T>;
  }

  return {
    async exchangeCodeForShortLivedToken(code: string, redirectUri: string): Promise<TokenResult> {
      const params = new URLSearchParams({
        client_id: env.META_APP_ID,
        client_secret: env.META_APP_SECRET,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code,
      });
      
      return fetchGraph<TokenResult>(`/oauth/access_token?${params.toString()}`, { method: 'GET' });
    },

    async exchangeForLongLivedToken(shortLivedToken: string): Promise<TokenResult> {
      const params = new URLSearchParams({
        grant_type: "fb_exchange_token",
        client_id: env.META_APP_ID,
        client_secret: env.META_APP_SECRET,
        fb_exchange_token: shortLivedToken,
      });

      return fetchGraph<TokenResult>(`/oauth/access_token?${params.toString()}`, { method: 'GET' });
    },

    async getInstagramBusinessProfile(accessToken: string): Promise<InstagramBusinessProfile> {
      // First, get the Facebook Pages the user manages
      const accountsRes = await fetchGraph<{ data: Array<{ id: string; access_token: string }> }>(
        `/me/accounts?access_token=${accessToken}`,
        { method: 'GET' }
      );

      if (!accountsRes.data || accountsRes.data.length === 0) {
        throw new Error("No Facebook Pages linked to this account.");
      }

      // For each page, try to get the connected Instagram Business account
      for (const page of accountsRes.data) {
        const pageRes = await fetchGraph<{ instagram_business_account?: { id: string } }>(
          `/${page.id}?fields=instagram_business_account&access_token=${accessToken}`,
          { method: 'GET' }
        );

        if (pageRes.instagram_business_account?.id) {
          const igAccountId = pageRes.instagram_business_account.id;
          
          // Fetch IG account details (like username)
          const igDetails = await fetchGraph<{ username: string }>(
            `/${igAccountId}?fields=username&access_token=${accessToken}`,
            { method: 'GET' }
          );

          return {
            igBusinessAccountId: igAccountId,
            pageId: page.id,
            username: igDetails.username,
          };
        }
      }

      throw new Error("No Instagram Professional account linked to the Facebook Pages.");
    },

    async listRecentMedia(accessToken: string, igBusinessAccountId: string, limit: number = 24): Promise<MediaItem[]> {
      const fields = "id,caption,media_type,thumbnail_url,permalink";
      const res = await fetchGraph<{ data: MediaItem[] }>(
        `/${igBusinessAccountId}/media?fields=${fields}&limit=${limit}&access_token=${accessToken}`,
        { method: 'GET' }
      );
      
      return res.data || [];
    },

    async sendPrivateReply({ accessToken, commentId, message }): Promise<SendPrivateReplyResult> {
      try {
        const res = await fetchGraph<{ id: string }>(
          `/${commentId}/private_replies`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({ message })
          }
        );
        return { ok: true, id: res.id };
      } catch (error: any) {
        // Extract inner error message if possible to match return type
        let errorMsg = error.message;
        let code;
        
        // Best effort parsing if we threw the generic "Graph API Error..." above
        const match = error.message.match(/Graph API Error: (.*) \(Code: (.*)\)/);
        if (match) {
           errorMsg = match[1];
           code = parseInt(match[2], 10);
        }
        return { ok: false, error: errorMsg, code };
      }
    }
  };
}
