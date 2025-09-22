'use client';

import { ChatWidget } from '../../components';
import { EmbedConfigResponse } from '../../types';

// Mock configuration for testing
const mockConfig: EmbedConfigResponse = {
  botName: 'Support Assistant',
  branding: {
    color: '#3B82F6',
    avatarUrl: '/next.svg', // Using existing asset for testing
  },
  chatbotPublicId: 'cb_test123',
};

export default function TestWidgetPage() {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          Chat Widget Test Page
        </h1>
        
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Widget Features Test
          </h2>
          <div className="space-y-4 text-gray-600">
            <p>✅ Floating button UI (56px diameter)</p>
            <p>✅ Expandable chat panel (360px desktop, full-screen mobile)</p>
            <p>✅ Message history display with typing indicators</p>
            <p>✅ Multi-line input support with Enter to send</p>
            <p>✅ Accessibility features (aria-live, keyboard navigation)</p>
            <p>✅ Responsive design</p>
            <p>✅ Error handling and rate limiting feedback</p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Test Instructions
          </h2>
          <div className="space-y-2 text-gray-600">
            <p>1. Click the floating chat button in the bottom-right corner</p>
            <p>2. Try typing a message and pressing Enter to send</p>
            <p>3. Test Shift+Enter for multi-line messages</p>
            <p>4. Press Escape to close the chat panel</p>
            <p>5. Test on mobile devices for responsive behavior</p>
            <p>6. Use screen reader to test accessibility features</p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Sample Content
          </h2>
          <div className="space-y-4 text-gray-600">
            <p>
              This is a test page to demonstrate the chat widget functionality. 
              The widget should appear as a floating button in the bottom-right corner.
            </p>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod 
              tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, 
              quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
            </p>
            <p>
              Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore 
              eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, 
              sunt in culpa qui officia deserunt mollit anim id est laborum.
            </p>
          </div>
        </div>
      </div>

      {/* Chat Widget */}
      <ChatWidget 
        chatbotId="cb_test123"
        config={mockConfig}
      />
    </div>
  );
}