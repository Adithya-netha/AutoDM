'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { startInstagramConnect } from '../../actions/instagram';

type ConnectionStatus = 'connected' | 'needs_reconnect' | 'expired' | 'disconnected';

export default function InstagramConnection({
  initialStatus,
  expiresAt,
}: {
  initialStatus: ConnectionStatus;
  expiresAt: string | null;
}) {
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const error = searchParams.get('error');
    const success = searchParams.get('success');

    if (error) {
      const messages: Record<string, string> = {
        denied: 'Instagram connection was cancelled.',
        not_professional: 'Connect a Professional Instagram account (Business or Creator).',
        no_page_linked: 'Link a Facebook Page to your Instagram account, then try again.',
        missing_params: 'Invalid response from Meta. Please try again.',
        invalid_state: 'Security verification failed. Please try again.',
        db_save_failed: 'Failed to save connection details.',
        oauth_failed: 'An unexpected error occurred during connection.',
      };
      setErrorMsg(messages[error] || messages.oauth_failed);
    }

    if (success === 'instagram_connected') {
      setSuccessMsg('Successfully connected your Instagram account!');
    }
  }, [searchParams]);

  // Check if token expires in less than 7 days
  const isExpiringSoon = expiresAt 
    ? new Date(expiresAt).getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000 
    : false;

  const handleConnect = async () => {
    await startInstagramConnect();
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6 mb-8 border border-gray-200 dark:border-gray-700">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
        Instagram Connection
      </h2>

      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 p-4 rounded-lg mb-4 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 p-4 rounded-lg mb-4 text-sm font-medium">
          {successMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Status:</span>
            {initialStatus === 'connected' ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                Connected
              </span>
            ) : initialStatus === 'needs_reconnect' || initialStatus === 'expired' ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                Needs Reconnect
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
                Not Connected
              </span>
            )}
          </div>
          
          {isExpiringSoon && initialStatus === 'connected' && (
            <p className="text-sm text-amber-600 dark:text-amber-400 mt-2">
              ⚠️ Reconnect Instagram — token expires soon.
            </p>
          )}
        </div>

        <button
          onClick={handleConnect}
          className="inline-flex justify-center items-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
        >
          {initialStatus === 'disconnected' ? 'Connect Instagram' : 'Reconnect'}
        </button>
      </div>
    </div>
  );
}
