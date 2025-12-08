import React, { useState, useEffect } from 'react';
import { Mail, Plus, Check, Trash2, RefreshCw, AlertCircle } from 'lucide-react';
import { emailAccountsService, EmailAccount } from '../../services/emailAccounts';

export const EmailSettings: React.FC = () => {
  const [emailAccounts, setEmailAccounts] = useState<EmailAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    provider: 'smtp' as 'gmail' | 'outlook' | 'smtp' | 'imap',
    emailAddress: '',
    smtpHost: '',
    smtpPort: '587',
    smtpUsername: '',
    smtpPassword: '',
    imapHost: '',
    imapPort: '993'
  });

  useEffect(() => {
    loadEmailAccounts();
  }, []);

  const loadEmailAccounts = async () => {
    try {
      setLoading(true);
      const accounts = await emailAccountsService.getAll();
      setEmailAccounts(accounts);
    } catch (err) {
      console.error('Failed to load email accounts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async () => {
    if (!addForm.emailAddress || !addForm.smtpHost || !addForm.smtpUsername || !addForm.smtpPassword) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      await emailAccountsService.create({
        emailAddress: addForm.emailAddress,
        provider: addForm.provider,
        smtpHost: addForm.smtpHost,
        smtpPort: parseInt(addForm.smtpPort),
        smtpUsername: addForm.smtpUsername,
        imapHost: addForm.imapHost || undefined,
        imapPort: addForm.imapPort ? parseInt(addForm.imapPort) : undefined,
        isActive: emailAccounts.length === 0,
        syncEnabled: true
      });

      alert('Email account connected successfully!');
      setShowAddModal(false);
      setAddForm({
        provider: 'smtp',
        emailAddress: '',
        smtpHost: '',
        smtpPort: '587',
        smtpUsername: '',
        smtpPassword: '',
        imapHost: '',
        imapPort: '993'
      });
      loadEmailAccounts();
    } catch (err: any) {
      console.error('Failed to add email account:', err);
      alert('Failed to connect email account. Please check your credentials.');
    }
  };

  const handleSetActive = async (id: string) => {
    try {
      await emailAccountsService.setActive(id);
      loadEmailAccounts();
      alert('Active email account updated!');
    } catch (err) {
      console.error('Failed to set active account:', err);
      alert('Failed to update active account');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this email account?')) {
      return;
    }

    try {
      await emailAccountsService.delete(id);
      loadEmailAccounts();
      alert('Email account removed successfully');
    } catch (err) {
      console.error('Failed to delete email account:', err);
      alert('Failed to remove email account');
    }
  };

  const getProviderName = (provider: string) => {
    switch (provider) {
      case 'gmail':
        return 'Gmail';
      case 'outlook':
        return 'Outlook';
      case 'smtp':
        return 'SMTP/IMAP';
      case 'imap':
        return 'IMAP';
      default:
        return provider;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-6 h-6 text-gray-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Email Integration</h2>
          <p className="mt-1 text-sm text-gray-600">
            Connect your email account to send campaigns and track replies
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Connect Email
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-sm text-blue-800">
            <p className="font-medium mb-1">Email Integration Setup</p>
            <p className="mb-2">
              To send emails through your account and track replies automatically, you'll need to provide your email server details (SMTP/IMAP).
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Gmail: Use App Password with smtp.gmail.com:587</li>
              <li>Outlook: Use smtp-mail.outlook.com:587</li>
              <li>Other: Contact your email provider for SMTP settings</li>
            </ul>
          </div>
        </div>
      </div>

      {emailAccounts.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <Mail className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No email accounts connected</h3>
          <p className="text-gray-600 mb-4">Connect your email account to start sending campaigns</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            Connect Email
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {emailAccounts.map((account) => (
            <div
              key={account.id}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Mail className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold text-gray-900">{account.emailAddress}</h3>
                      {account.isActive && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          <Check className="w-3 h-3 mr-1" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      {getProviderName(account.provider)} • {account.smtpHost}
                    </p>
                    {account.lastSyncAt && (
                      <p className="text-xs text-gray-500 mt-1">
                        Last synced: {new Date(account.lastSyncAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {!account.isActive && (
                    <button
                      onClick={() => handleSetActive(account.id)}
                      className="px-3 py-1 text-sm border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(account.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-gray-900">Connect Email Account</h3>
              <p className="mt-1 text-sm text-gray-600">
                Enter your email server details to connect your account
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={addForm.emailAddress}
                  onChange={(e) => setAddForm({ ...addForm, emailAddress: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="your@email.com"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    SMTP Host
                  </label>
                  <input
                    type="text"
                    value={addForm.smtpHost}
                    onChange={(e) => setAddForm({ ...addForm, smtpHost: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    SMTP Port
                  </label>
                  <input
                    type="number"
                    value={addForm.smtpPort}
                    onChange={(e) => setAddForm({ ...addForm, smtpPort: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="587"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  SMTP Username
                </label>
                <input
                  type="text"
                  value={addForm.smtpUsername}
                  onChange={(e) => setAddForm({ ...addForm, smtpUsername: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Usually your email address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  SMTP Password / App Password
                </label>
                <input
                  type="password"
                  value={addForm.smtpPassword}
                  onChange={(e) => setAddForm({ ...addForm, smtpPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Your password or app-specific password"
                />
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium text-gray-700 mb-3">IMAP Settings (Optional - for reply tracking)</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      IMAP Host
                    </label>
                    <input
                      type="text"
                      value={addForm.imapHost}
                      onChange={(e) => setAddForm({ ...addForm, imapHost: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="imap.gmail.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      IMAP Port
                    </label>
                    <input
                      type="number"
                      value={addForm.imapPort}
                      onChange={(e) => setAddForm({ ...addForm, imapPort: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="993"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 bg-gray-50 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setAddForm({
                    provider: 'smtp',
                    emailAddress: '',
                    smtpHost: '',
                    smtpPort: '587',
                    smtpUsername: '',
                    smtpPassword: '',
                    imapHost: '',
                    imapPort: '993'
                  });
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddAccount}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Connect Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
