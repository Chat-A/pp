// 1. Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyC3cEjVZzbDxQZLtg9smqz5Y5LXnxXB-b4",
    authDomain: "chat-8be0f.firebaseapp.com",
    databaseURL: "https://chat-8be0f-default-rtdb.firebaseio.com",
    projectId: "chat-8be0f",
    storageBucket: "chat-8be0f.firebasestorage.app",
    messagingSenderId: "923313015955",
    appId: "1:923313015955:web:798416ee8a5fbbf5c41166",
    measurementId: "G-JX7X8D8S4C"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();


let DEFAULT_PROFILE_PIC = "https://i.postimg.cc/Ss8HMm3q/Adobe-Express-file.jpg";

// Avatar List
const AVATAR_LIST = [
    "https://i.postimg.cc/MHmgpx3L/free-photo-cartoon-characters-1036629-4876.jpg",
    "https://i.postimg.cc/KzGJZLL5/cute-cartoon-boy-with-glasses-giving-thumbs-up-orange-outfit-blue-background-generative-ai-58409-839.jpg",
    "https://i.postimg.cc/LX9NHffv/um-avatar-de-desenho-animado-de-um-homem-com-um-sorriso-no-rosto-706163-5136.jpg",
    "https://i.postimg.cc/504nxvvg/V2NLg1Pkg4Yg-ZZxbrabg.webp",
    "https://i.postimg.cc/26k2zvvw/man-with-glasses-yellow-shirt-with-shirt-that-says-he-is-wearing-yellow-shirt-1103290-19136.jpg",
    "https://i.postimg.cc/B6SMqDDV/picture-man-wearing-headphones-wearing-shirt-that-says-name-1103290-25305.jpg",
    "https://i.postimg.cc/cHxXsYY5/d9e6788bbfc19b637964107c6c71de1f.jpg",
    "https://i.postimg.cc/66dnHTvX/3154293.png",
    "https://i.postimg.cc/KvfL2VQY/2566203.png",
    "https://i.postimg.cc/9fRqyf22/1533748.png",
    "https://i.postimg.cc/4yZ7Cb9G/7981261.png",
    "https://i.postimg.cc/2jFLQJs1/2302845.png",
    "https://i.postimg.cc/QdVBrMH7/7981269.png",
    "https://i.postimg.cc/DzX88YQ1/3984615.png",
    "https://i.postimg.cc/9MP0BRn0/2059570.png",
    "https://i.postimg.cc/Y0bS5c7Q/1978043.png"
];

let currentUser = null;
let currentChatId = null;
let currentFriendUid = null;
let currentFriendBlockedStatus = false; // Added to track friend's blocked status
let unsubscribeMessages = null;
let typingTimer = null;
let selectedMessage = null;
let notificationCount = 0;
let requestCount = 0;
let isSendingRequest = false;
let isUserBlocked = false; // Tracks if the current logged-in user is blocked by admin.

// Variables for chat list item options
let chatOptionsTargetChatId = null;
let chatOptionsTargetFriendUid = null;
let chatOptionsTargetFriendName = null;
let chatOptionsTargetFriendBlockedStatus = false;


// NEW WebRTC variables
let localStream;
let peerConnection;
const rtcConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
// END NEW WebRTC variables

 
function generateUserIdCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return '#' + result;
}

   
function initAvatarGrid() {
    const grid = document.getElementById('avatarGrid');
    grid.innerHTML = '';
    
    
    AVATAR_LIST.forEach(url => {
        const img = document.createElement('img');
        img.src = url;
        img.className = 'avatar-option';
        img.onclick = () => selectAvatar(url);
        grid.appendChild(img);
    });
    
 
    db.collection('galleryImages').get()
        .then((querySnapshot) => {
            querySnapshot.forEach((doc) => {
                const imageData = doc.data();
                const img = document.createElement('img');
                img.src = imageData.url;
                img.className = 'avatar-option';
                img.onclick = () => selectAvatar(imageData.url);
                grid.appendChild(img);
            });
        })
        .catch((error) => {
            console.error("Error loading gallery images: ", error);
        });
}

   
function loadDefaultProfilePicture() {
    db.collection('settings').doc('defaultProfile').get()
        .then((doc) => {
            if (doc.exists) {
                DEFAULT_PROFILE_PIC = doc.data().imageUrl;
            }
        })
        .catch((error) => {
            console.error("Error loading default profile picture: ", error);
        });
}

   
auth.onAuthStateChanged(user => {
    if (user) {
        currentUser = user;
        
       
        loadDefaultProfilePicture();
        
      
        db.collection('users').doc(user.uid).get()
            .then((doc) => {
                if (doc.exists) {
                    const userData = doc.data();
                    if (userData.isBlocked) {
                        isUserBlocked = true;
                        showBlockedOverlay(userData.blockMessage || "আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।");
                        return;
                    }
                }
                
                // User is not blocked, proceed with normal login
                document.getElementById('loginScreen').style.display = 'none';
                document.getElementById('appContainer').style.display = 'flex';
                
                let photoURL = user.photoURL;
                
                if (!photoURL || photoURL === "") {
                    photoURL = DEFAULT_PROFILE_PIC;
                    
                    db.collection('users').doc(user.uid).update({
                        photoURL: photoURL
                    }).catch(err => {
                        db.collection('users').doc(user.uid).set({
                            photoURL: photoURL
                        }, { merge: true });
                    });
                    
                    user.updateProfile({
                        photoURL: photoURL
                    }).catch(e => console.log("Profile update skipped:", e));
                }

                document.getElementById('myAvatar').src = photoURL;
                document.getElementById('myName').innerText = user.displayName;

                // Check if user has ID code, if not generate one
                db.collection('users').doc(user.uid).get().then(doc => {
                    const userData = doc.data();
                    if (!userData || !userData.idCode) {
                        const idCode = generateUserIdCode();
                        db.collection('users').doc(user.uid).update({
                            idCode: idCode
                        });
                    }
                });

                db.collection('users').doc(user.uid).set({
                    name: user.displayName || user.email.split('@')[0],
                    email: user.email.toLowerCase(),
                    photoURL: photoURL, 
                    uid: user.uid,
                    lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
                    online: true
                }, { merge: true });

                loadChatList();
                initializeNotificationListener();
                initializeFriendRequestListener();
                // NEW: Initialize incoming call listener here
                initializeIncomingCallListener();
                // END NEW

                if (window.location.hash === '#self') {
                    openSelfChat();
                }
            })
            .catch((error) => {
                console.error("Error checking user status:", error);
                // Show error and redirect to login
                auth.signOut();
                window.location.href = 'Registration-Login.html';
            });
    } else {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('appContainer').style.display = 'none';
        currentUser = null;
        
        setTimeout(() => {
            window.location.href = 'Registration-Login.html';
        }, 1500);
    }
});

// Show blocked overlay
function showBlockedOverlay(message) {
    document.getElementById('adminMessage').innerText = message;
    document.getElementById('blockedOverlay').style.display = 'flex';
    
    // Disable all interactive elements
    document.querySelectorAll('button, input, a, .chat-list-item').forEach(el => {
        el.classList.add('disabled-btn');
    });
}

// 4. Login & Logout
function handleLogout() {
    Swal.fire({
        title: 'লগ আউট?',
        text: "আপনি কি লগ আউট করতে চান?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#00a884',
        confirmButtonText: 'হ্যাঁ',
        cancelButtonText: 'না'
    }).then((result) => {
        if (result.isConfirmed) {
            db.collection('users').doc(currentUser.uid).update({
                online: false,
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            }).then(() => {
                auth.signOut();
                window.location.href = 'Registration-Login.html';
            });
        }
    });
}

// 5. Add Friend
async function openAddFriendModal() {
    const { value: email } = await Swal.fire({
        title: 'নতুন চ্যাট শুরু করুন',
        input: 'email',
        inputLabel: 'বন্ধুর ইমেইল এড্রেস লিখুন',
        inputPlaceholder: 'friend@example.com',
        showCancelButton: true,
        confirmButtonText: 'চ্যাট শুরু করুন',
        confirmButtonColor: '#00a884'
    });

    if (email) {
        searchUserByEmail(email.toLowerCase());
    }
}

async function searchUserByEmail(email) {
    if (email === currentUser.email.toLowerCase()) {
        openSelfChat();
        return;
    }

    try {
        const snapshot = await db.collection('users').where('email', '==', email).get();
        
        if (snapshot.empty) {
            Swal.fire('পাওয়া যায়নি', 'এই ইমেইল দিয়ে কোনো একাউন্ট খোলা হয়নি।', 'info');
            return;
        }

        const friendData = snapshot.docs[0].data();
        startChat(friendData);

    } catch (error) {
        console.error(error);
        Swal.fire('ত্রুটি', 'ব্যবহারকারী খুঁজতে সমস্যা হয়েছে।', 'error');
    }
}

// 6. Start Chat
function startChat(friendData) {
    const chatId = currentUser.uid < friendData.uid 
        ? `${currentUser.uid}_${friendData.uid}` 
        : `${friendData.uid}_${currentUser.uid}`;

    const chatInfoForMe = {
        chatId: chatId,
        friendUid: friendData.uid,
        friendName: friendData.name,
        friendEmail: friendData.email,
        friendPhoto: friendData.photoURL,
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
        unreadCount: 0,
        isBlocked: false, // Default: not blocked
        blockedAt: null,
        unblockedAt: null
    };
    
    const chatInfoForFriend = {
        chatId: chatId,
        friendUid: currentUser.uid,
        friendName: currentUser.displayName,
        friendEmail: currentUser.email,
        friendPhoto: currentUser.photoURL || DEFAULT_PROFILE_PIC,
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
        unreadCount: 0,
        isBlocked: false, // Default: not blocked
        blockedAt: null,
        unblockedAt: null
    };

    db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).set(chatInfoForMe, { merge: true });
    db.collection('users').doc(friendData.uid).collection('activeChats').doc(chatId).set(chatInfoForFriend, { merge: true });

    loadChatInterface(chatId, friendData);
}

// 7. Open Self Chat
function openSelfChat() {
    const chatId = `self_${currentUser.uid}`;
    
    const chatInfo = {
        chatId: chatId,
        friendUid: currentUser.uid,
        friendName: 'Message yourself',
        friendEmail: currentUser.email,
        friendPhoto: currentUser.photoURL || DEFAULT_PROFILE_PIC,
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
        unreadCount: 0,
        isSelfChat: true,
        isBlocked: false, // Self chat cannot be blocked
        blockedAt: null,
        unblockedAt: null
    };
    
    db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).set(chatInfo, { merge: true });
    loadSelfChatInterface(chatId);
}

// 8. Load Self Chat Interface
function loadSelfChatInterface(chatId) {
    currentChatId = chatId;
    currentFriendUid = null;
    currentFriendBlockedStatus = false;
    
    document.getElementById('welcomeScreen').style.display = 'none';
    document.getElementById('chatHeader').style.display = 'flex';
    document.getElementById('messagesContainer').style.display = 'flex';
    document.getElementById('chatInputArea').style.display = 'flex';
    document.getElementById('blockedChatMessage').style.display = 'none'; // Ensure hidden for self chat
    
    if (window.innerWidth <= 768) {
        document.getElementById('chatWindow').classList.add('active');
    }

    document.getElementById('friendName').innerText = 'Message yourself';
    document.getElementById('friendAvatar').src = currentUser.photoURL || DEFAULT_PROFILE_PIC;
    document.getElementById('friendStatus').innerText = 'online';
    
    document.getElementById('friendAvatar').onclick = null;
    
    loadChatList(); 
    loadMessages(chatId);
}

// 9. Load Chat List
function loadChatList() {
    db.collection('users').doc(currentUser.uid).collection('activeChats')
        .orderBy('lastUpdated', 'desc')
        .onSnapshot(snapshot => {
            const chatListDiv = document.getElementById('chatList');
            chatListDiv.innerHTML = '';

            if (snapshot.empty) {
                chatListDiv.innerHTML = '<p style="text-align: center; color: var(--text-muted); margin-top: 20px; font-size: 14px;">কোনো চ্যাট নেই।<br>উপরের (+) আইকনে ক্লিক করে ফ্রেন্ড অ্যড করুন।</p>';
                return;
            }

            snapshot.forEach(doc => {
                const data = doc.data();
                const isBlocked = data.isBlocked || false;

                const div = document.createElement('div');
                // Add long-press/right-click listener
                let touchStartTimer = null;
                div.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    openChatListItemOptions(data.chatId, data.friendUid, data.friendName, isBlocked);
                });
                div.addEventListener('touchstart', (e) => {
                    touchStartTimer = setTimeout(() => {
                        e.preventDefault();
                        openChatListItemOptions(data.chatId, data.friendUid, data.friendName, isBlocked);
                    }, 500); // 500ms for long press
                });
                div.addEventListener('touchend', () => {
                    clearTimeout(touchStartTimer);
                });
                div.addEventListener('touchmove', () => {
                    clearTimeout(touchStartTimer);
                });


                div.className = `chat-list-item ${currentChatId === data.chatId ? 'active' : ''}`;
                
                db.collection('users').doc(data.friendUid).get().then(friendDoc => {
                    const friendData = friendDoc.data();
                    const isOnline = friendData && friendData.online;

                    let lastMessageContent = data.lastMessage || data.friendEmail;
                    if (isBlocked) {
                        lastMessageContent = '<i class="fas fa-ban" style="color: #ff4d4d; margin-right: 5px;"></i> আপনি ব্লক করেছেন';
                    } else if (data.lastMessageType === 'image') {
                        lastMessageContent = '<i class="fas fa-image"></i> ছবি';
                    } else if (data.lastMessageType === 'system_chat_deleted') {
                        lastMessageContent = `<i class="fas fa-trash-alt" style="margin-right: 5px;"></i> চ্যাট ডিলিট করা হয়েছে`;
                    }
                    
                    div.innerHTML = `
                        <div style="position: relative;">
                            <img src="${data.friendPhoto || DEFAULT_PROFILE_PIC}" alt="Avatar">
                            ${isOnline && !isBlocked ? '<div class="online-indicator"></div>' : ''}
                        </div>
                        <div class="chat-info">
                            <h4>${data.friendName}</h4>
                            <p>${lastMessageContent}</p>
                        </div>
                        <div class="chat-meta">
                            <div class="chat-time">${formatTime(data.lastUpdated)}</div>
                            ${data.unreadCount > 0 && !isBlocked ? `<div class="unread-badge">${data.unreadCount}</div>` : ''}
                            <i class="fas fa-ellipsis-h chat-item-options" onclick="event.stopPropagation(); openChatListItemOptions('${data.chatId}', '${data.friendUid}', '${data.friendName}', ${isBlocked})"></i>
                        </div>
                    `;
                });
                
                div.onclick = () => {
                    db.collection('users').doc(currentUser.uid).collection('activeChats').doc(data.chatId).update({
                        unreadCount: 0
                    });
                    
                    if (data.isSelfChat) {
                        loadSelfChatInterface(data.chatId);
                    } else {
                        loadChatInterface(data.chatId, {
                            uid: data.friendUid,
                            name: data.friendName,
                            email: data.friendEmail,
                            photoURL: data.friendPhoto || DEFAULT_PROFILE_PIC,
                            isBlocked: isBlocked // Pass blocked status
                        });
                    }
                };
                
                chatListDiv.appendChild(div);
            });
        });
}

// 10. Load Interface
function loadChatInterface(chatId, friendData) {
    currentChatId = chatId;
    currentFriendUid = friendData.uid;
    currentFriendBlockedStatus = friendData.isBlocked || false;
    
    document.getElementById('welcomeScreen').style.display = 'none';
    document.getElementById('chatHeader').style.display = 'flex';
    document.getElementById('messagesContainer').style.display = 'flex';
    
    if (window.innerWidth <= 768) {
        document.getElementById('chatWindow').classList.add('active');
    }

    document.getElementById('friendName').innerText = friendData.name;
    document.getElementById('friendAvatar').src = friendData.photoURL;
    
    document.getElementById('friendAvatar').onclick = function() {
        viewUserProfile(friendData.uid);
    };
    
    db.collection('users').doc(friendData.uid).onSnapshot(doc => {
        const friendDataOnlineStatus = doc.data();
        if (friendDataOnlineStatus && friendDataOnlineStatus.online && !currentFriendBlockedStatus) {
            document.getElementById('friendStatus').innerText = 'online';
        } else if (currentFriendBlockedStatus) {
            document.getElementById('friendStatus').innerText = 'Blocked';
        }
        else {
            document.getElementById('friendStatus').innerText = 'offline';
        }
    });

    // Handle blocked status in chat window
    if (currentFriendBlockedStatus) {
        document.getElementById('blockedChatMessage').style.display = 'flex';
        document.getElementById('blockedMessageText').innerText = `আপনি ${friendData.name} কে ব্লক করেছেন। আপনি আর মেসেজ বা কল করতে পারবেন না।`;
        document.getElementById('chatInputArea').style.display = 'none';
    } else {
        document.getElementById('blockedChatMessage').style.display = 'none';
        document.getElementById('chatInputArea').style.display = 'flex';
    }

    loadChatList(); 
    loadMessages(chatId);
}

function closeChatMobile() {
    document.getElementById('chatWindow').classList.remove('active');
   
    currentChatId = null;
    currentFriendUid = null;
    currentFriendBlockedStatus = false;
}

// 11. Messages
function loadMessages(chatId) {
    if (unsubscribeMessages) unsubscribeMessages();

    unsubscribeMessages = db.collection('chats').doc(chatId).collection('messages')
        .orderBy('timestamp', 'asc')
        .onSnapshot(snapshot => {
            const container = document.getElementById('messagesContainer');
            const typingIndicator = document.getElementById('typingIndicator');
            container.innerHTML = '';
            container.appendChild(typingIndicator); // Always append for later use

            // If the current friend is blocked, we hide the typing indicator and prevent message display logic
            if (currentFriendBlockedStatus) {
                typingIndicator.style.display = 'none';
                return; // Exit early, no messages shown/processed for blocked chat
            }
            
            snapshot.forEach(doc => {
                const msg = doc.data();
                const isMyMsg = msg.senderId === currentUser.uid;
                
                const div = document.createElement('div');
                div.className = `message-row ${isMyMsg ? 'my-msg' : 'friend-msg'}`;
                
                const reactionsHtml = msg.reactions ? 
                    `<div class="msg-reactions">
                        ${Object.entries(msg.reactions).map(([emoji, users]) => 
                            `<span class="msg-reaction">${emoji} ${users.length}</span>`
                        ).join('')}
                    </div>` : '';
                
                // Dynamically generate message content based on type
                let messageContentHtml = '';
                if (msg.type === 'image') {
                    messageContentHtml = `<img src="${msg.content}" class="chat-image-msg" style="max-width: 200px; border-radius: 10px; cursor: pointer;" onclick="window.open('${msg.content}', '_blank')" alt="Image">`;
                } else { // Default to text if type is not image or not specified
                    messageContentHtml = msg.text;
                }

                div.innerHTML = `
                    <div class="msg-bubble" data-message-id="${doc.id}" oncontextmenu="openContextMenu(event, '${doc.id}')">
                        ${messageContentHtml}
                        <span class="msg-time">${msg.timestamp ? new Date(msg.timestamp.seconds * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}</span>
                        ${isMyMsg ? `<span class="msg-status">${msg.read ? '<i class="fas fa-check-double" style="color: #4fc3f7;"></i>' : '<i class="fas fa-check"></i>'}</span>` : ''}
                        ${reactionsHtml}
                    </div>
                `;
                container.appendChild(div);
            });
            
            container.scrollTop = container.scrollHeight;
            
            if (snapshot.size > 0) {
                const lastMessage = snapshot.docs[snapshot.docs.length - 1];
                if (lastMessage.data().senderId !== currentUser.uid && !lastMessage.data().read) {
                    db.collection('chats').doc(chatId).collection('messages').doc(lastMessage.id).update({
                        read: true
                    });
                }
            }
        });
}

// 12. Send Message
function sendMessage() {
    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

    // Check if current friend is blocked by the current user
    if (currentFriendBlockedStatus) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনি এই ব্যবহারকারীকে ব্লক করেছেন। মেসেজ পাঠানো সম্ভব নয়।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    const input = document.getElementById('messageInput');
    const text = input.value.trim();
    
    if (text && currentChatId) {
        input.value = '';
        
        const messageData = {
            text: text,
            senderId: currentUser.uid,
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            read: false,
            type: 'text' // Explicitly set type for text messages
        };

        db.collection('chats').doc(currentChatId).collection('messages').add(messageData);
        
        const friendUid = currentChatId.replace(currentUser.uid, '').replace('_', '');
        
        db.collection('users').doc(currentUser.uid).collection('activeChats').doc(currentChatId).update({ 
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
            lastMessage: text,
            lastMessageType: 'text'
        });
        
        if (!currentChatId.startsWith('self_')) {
            db.collection('users').doc(friendUid).collection('activeChats').doc(currentChatId).get().then(doc => {
                const currentUnreadCount = doc.data().unreadCount || 0;
                db.collection('users').doc(friendUid).collection('activeChats').doc(currentChatId).update({ 
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                    lastMessage: text,
                    lastMessageType: 'text',
                    unreadCount: currentUnreadCount + 1
                });
            });
            
            db.collection('users').doc(friendUid).get().then(friendDoc => {
                if (friendDoc.exists && friendDoc.data().online) {
                    console.log('Notification sent to friend');
                }
            });
        }
    }
}

// Renamed from handleEnter to handleKeyPress as per user's requested snippet
function handleKeyPress(e) {
    // Only send message if not blocked
    if (currentFriendBlockedStatus) return;
    if (e.key === 'Enter') sendMessage();
}

function filterChats() {
    const input = document.getElementById('searchChatInput').value.toLowerCase();
    const items = document.querySelectorAll('.chat-list-item');
    items.forEach(item => {
        const name = item.querySelector('h4').innerText.toLowerCase();
        const lastMsg = item.querySelector('p').innerText.toLowerCase(); // Check last message too
        if (name.includes(input) || lastMsg.includes(input)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
}

function handleInput() {
    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        return;
    }

    // If current friend is blocked, typing indicator should not be active
    if (currentFriendBlockedStatus) {
        document.getElementById('typingIndicator').style.display = 'none';
        return;
    }
    
    const input = document.getElementById('messageInput');
    const hasText = input.value.trim().length > 0;
    
    if (currentChatId) {
        const friendUid = currentChatId.replace(currentUser.uid, '').replace('_', '');
        
        db.collection('users').doc(currentUser.uid).update({
            typing: true,
            typingIn: currentChatId
        });
        
        if (typingTimer) clearTimeout(typingTimer);
        
        typingTimer = setTimeout(() => {
            db.collection('users').doc(currentUser.uid).update({
                typing: false
            });
        }, 1000);
        
        if (!currentChatId.startsWith('self_')) {
            db.collection('users').doc(friendUid).onSnapshot(doc => {
                const userData = doc.data();
                if (userData && userData.typing && userData.typingIn === currentChatId) {
                    document.getElementById('typingIndicator').style.display = 'block';
                } else {
                    document.getElementById('typingIndicator').style.display = 'none';
                }
            });
        }
    }
}



function openContextMenu(event, messageId) {
    event.preventDefault();
    selectedMessage = messageId;
    
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = `${event.pageX}px`;
    contextMenu.style.top = `${event.pageY}px`;
    
    document.addEventListener('click', closeContextMenu);
}

function closeContextMenu() {
    document.getElementById('contextMenu').style.display = 'none';
    document.removeEventListener('click', closeContextMenu);
}

function replyMessage() {
    if (selectedMessage) {
        console.log('Reply to message:', selectedMessage);
        closeContextMenu();
    }
}

function forwardMessage() {
    if (selectedMessage) {
        console.log('Forward message:', selectedMessage);
        closeContextMenu();
    }
}

function copyMessage() {
    if (selectedMessage) {
        db.collection('chats').doc(currentChatId).collection('messages').doc(selectedMessage).get().then(doc => {
            const messageData = doc.data();
            let messageToCopy = '';
            if (messageData.type === 'image') {
                messageToCopy = messageData.content; // Copy the image URL
            } else {
                messageToCopy = messageData.text; // Copy the text content
            }
            
            navigator.clipboard.writeText(messageToCopy).then(() => {
                Swal.fire({
                    icon: 'success',
                    title: 'কপি হয়েছে',
                    text: 'মেসেজ ক্লিপবোর্ডে কপি হয়েছে',
                    timer: 1500,
                    showConfirmButton: false
                });
            }).catch(err => {
                console.error('Failed to copy: ', err);
                Swal.fire({
                    icon: 'error',
                    title: 'কপি করতে সমস্যা',
                    text: 'ক্লিপবোর্ডে কপি করতে সমস্যা হয়েছে।',
                    timer: 1500,
                    showConfirmButton: false
                });
            });
        });
        
        closeContextMenu();
    }
}

function deleteMessage() {
    if (selectedMessage) {
        Swal.fire({
            title: 'মেসেজ ডিলিট করবেন?',
            text: "এই মেসেজটি ডিলিট করা হবে",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#00a884',
            confirmButtonText: 'ডিলিট করুন',
            cancelButtonText: 'বাতিল'
        }).then((result) => {
            if (result.isConfirmed) {
                db.collection('chats').doc(currentChatId).collection('messages').doc(selectedMessage).delete()
                    .then(() => {
                        Swal.fire(
                            'ডিলিট হয়েছে',
                            'মেসেজ ডিলিট করা হয়েছে',
                            'success'
                        );
                    });
            }
        });
        
        closeContextMenu();
    }
}

// --- PROFILE & AVATAR LOGIC ---

async function openProfileModal() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    const userDoc = await db.collection('users').doc(currentUser.uid).get();
    const userData = userDoc.data();

    document.getElementById('profileModal').style.display = 'flex';
    document.getElementById('profileAvatar').src = currentUser.photoURL || DEFAULT_PROFILE_PIC;
    document.getElementById('profileName').innerText = currentUser.displayName;
    document.getElementById('profileEmail').innerText = currentUser.email;
    
    // Display user ID code
    const idCode = userData && userData.idCode ? userData.idCode : 'লোড হচ্ছে...';
    document.getElementById('profileIdText').innerText = 'ID: ' + idCode;
    
    const birthday = userData && userData.birthday ? userData.birthday : 'জন্মদিন যোগ করা হয়নি';
    document.getElementById('profileBirthday').innerText = '🎂 ' + birthday;
    
    // Display bio/status
    const bio = userData && userData.bio ? userData.bio : 'বায়ো/স্ট্যাটাস যোগ করুন';
    document.getElementById('profileBio').innerText = bio;

    // Show/Hide Logic
    document.getElementById('btnEditProfile').style.display = 'block';
    document.getElementById('btnChangeAvatar').style.display = 'block';
    document.getElementById('profileImageInput').style.display = 'none'; // Keep hidden
    document.getElementById('btnUploadProfilePic').style.display = 'block'; // Show the new upload button
}

async function viewUserProfile(uid) {
    const userDoc = await db.collection('users').doc(uid).get();
    
    if (!userDoc.exists) {
        Swal.fire('ত্রুটি', 'ইউজার তথ্য পাওয়া যায়নি', 'error');
        return;
    }

    const userData = userDoc.data();

    document.getElementById('profileModal').style.display = 'flex';
    document.getElementById('profileAvatar').src = userData.photoURL || DEFAULT_PROFILE_PIC;
    document.getElementById('profileName').innerText = userData.name;
    document.getElementById('profileEmail').innerText = userData.email;
    
    // Display user ID code
    const idCode = userData && userData.idCode ? userData.idCode : 'লোড হচ্ছে...';
    document.getElementById('profileIdText').innerText = 'ID: ' + idCode;
    
    const birthday = userData.birthday ? new Date(userData.birthday).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }) : 'জন্মদিন যোগ করা হয়নি';
    document.getElementById('profileBirthday').innerText = '🎂 ' + birthday;
    
    // Display bio/status
    const bio = userData && userData.bio ? userData.bio : 'বায়ো/স্ট্যাটাস যোগ করা হয়নি';
    document.getElementById('profileBio').innerText = bio;

    // Show/Hide Logic (Friend's profile)
    document.getElementById('btnEditProfile').style.display = 'none';
    document.getElementById('btnChangeAvatar').style.display = 'none';
    document.getElementById('btnUploadProfilePic').style.display = 'none'; // Hide for friend's profile
}

function closeProfileModal() {
    document.getElementById('profileModal').style.display = 'none';
}

// Avatar Gallery Functions
function openAvatarGallery() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    document.getElementById('avatarGalleryModal').style.display = 'flex';
}

function closeAvatarGallery() {
    document.getElementById('avatarGalleryModal').style.display = 'none';
}

async function selectAvatar(url) {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    Swal.fire({
        title: 'আপডেট হচ্ছে...',
        html: 'দয়া করে অপেক্ষা করুন',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    try {
        await currentUser.updateProfile({
            photoURL: url
        });
        
        await db.collection('users').doc(currentUser.uid).update({
            photoURL: url
        });

        document.getElementById('myAvatar').src = url;
        document.getElementById('profileAvatar').src = url;
        
        // If in self chat, update header avatar
        if (currentChatId && currentChatId.startsWith('self_')) {
            document.getElementById('friendAvatar').src = url;
        }

        Swal.fire({
            icon: 'success',
            title: 'সফল',
            text: 'প্রোফাইল ছবি পরিবর্তন হয়েছে',
            timer: 1500,
            showConfirmButton: false
        });

        closeAvatarGallery();
        openProfileModal();

   
        loadChatList();

    } catch (error) {
        console.error("Error updating avatar:", error);
        Swal.fire('ত্রুটি', 'ছবি আপডেট করতে সমস্যা হয়েছে', 'error');
    }
}

async function editProfile() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    const userDoc = await db.collection('users').doc(currentUser.uid).get();
    const userData = userDoc.data();
    
    const existingBirthday = userData && userData.birthday ? userData.birthday : '';
    const existingBio = userData && userData.bio ? userData.bio : '';

    // Use a more controlled SweetAlert2 configuration
    const { value: formValues, isConfirmed } = await Swal.fire({
        title: 'প্রোফাইল সম্পাদনা',
        html: `
            <div style="text-align: left; margin: 20px 0;">
                <label style="display: block; margin-bottom: 8px; color: var(--text-secondary); font-size: 14px; font-weight: 500;">নাম</label>
                <input id="swal-input1" class="swal2-input" placeholder="নাম" value="${currentUser.displayName || ''}" style="width: 100%; margin-bottom: 15px;">
                
                <label style="display: block; margin-bottom: 8px; color: var(--text-secondary); font-size: 14px; font-weight: 500;">বায়ো/স্ট্যাটাস</label>
                <textarea id="swal-input2" class="swal2-textarea" placeholder="বায়ো/স্ট্যাটাস (যেমন: Busy, Available, etc.)" style="width: 100%; height: 80px; margin-bottom: 15px; padding: 8px; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--hover-bg); color: var(--text-primary); resize: vertical;">${existingBio}</textarea>
                
                <label style="display: block; margin-bottom: 8px; color: var(--text-secondary); font-size: 14px; font-weight: 500;">জন্মদিন</label>
                <input id="swal-input3" type="date" class="swal2-input" value="${existingBirthday}" style="width: 100%;">
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'সংরক্ষণ করুন',
        confirmButtonColor: '#00a884',
        cancelButtonText: 'বাতিল',
        preConfirm: () => {
            return [
                document.getElementById('swal-input1').value,
                document.getElementById('swal-input2').value,
                document.getElementById('swal-input3').value
            ]
        },
        didOpen: () => {
            // Add custom styles to ensure proper z-index
            const popup = Swal.getPopup();
            if (popup) {
                popup.style.zIndex = '4000';
            }
            
            // Make sure inputs are focusable
            const inputs = popup.querySelectorAll('input, textarea');
            inputs.forEach(input => {
                input.style.position = 'relative';
                input.style.zIndex = '10';
            });
        }
    });

    if (isConfirmed && formValues) {
        const [newName, newBio, newBirthday] = formValues;
        
        if (newName.trim() !== "") {
            try {
                await currentUser.updateProfile({
                    displayName: newName
                });
                
                await db.collection('users').doc(currentUser.uid).update({
                    name: newName,
                    bio: newBio,
                    birthday: newBirthday
                });
                
                document.getElementById('myName').innerText = newName;
                document.getElementById('profileName').innerText = newName;
                
                Swal.fire({
                    icon: 'success',
                    title: 'আপডেট হয়েছে',
                    text: 'আপনার প্রোফাইল সফলভাবে আপডেট হয়েছে',
                    timer: 1500,
                    showConfirmButton: false
                });
                
                closeProfileModal();
                openProfileModal();
            } catch (error) {
                console.error('Error updating profile:', error);
                Swal.fire('ত্রুটি', 'প্রোফাইল আপডেট করতে সমস্যা হয়েছে', 'error');
            }
        } else {
            Swal.fire('ত্রুটি', 'নাম ঘরটি খালি রাখা যাবে না', 'error');
        }
    }
}

// --- FRIEND REQUEST LOGIC ---

function openFriendRequestModal() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    document.getElementById('friendRequestModal').style.display = 'flex';
    // Reset inputs
    document.getElementById('nameInput').value = '';
    document.getElementById('idInput').value = '';
    // REMOVED: document.getElementById('emailInput').value = '';
    // Reset to first tab
    switchTab('name', document.querySelector('.tab-btn.active'));
}

function closeFriendRequestModal() {
    document.getElementById('friendRequestModal').style.display = 'none';
    isSendingRequest = false;
}

function switchTab(tabName, btnElement) {
    // Prevent multiple clicks while sending request
    if (isSendingRequest) return;
    
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    btnElement.classList.add('active');
    
    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tabName + 'Tab').classList.add('active');
}

async function sendFriendRequest(type) {
    // Prevent multiple requests
    if (isSendingRequest) {
        return;
    }
    
    isSendingRequest = true;
    
    let searchValue = '';
    let searchField = '';
    
    if (type === 'name') {
        searchValue = document.getElementById('nameInput').value.trim();
        searchField = 'name';
    } else if (type === 'id') {
        searchValue = document.getElementById('idInput').value.trim();
        searchField = 'idCode';
    } 
  
    
    if (!searchValue) {
        Swal.fire({
            icon: 'warning',
            title: 'সতর্কতা',
            text: 'অনুগ্রহ করে একটি মান প্রবেশ করুন',
            confirmButtonColor: '#00a884'
        });
        isSendingRequest = false;
        // Reset buttons
        const buttons = document.querySelectorAll('.send-request-btn');
        buttons.forEach(btn => {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
        });
        return;
    }
 
    
    // Disable button and show loading
    const buttons = document.querySelectorAll('.send-request-btn');
    buttons.forEach(btn => {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> পাঠানো হচ্ছে...';
    });
    
    try {
        let query;
        if (searchField === 'name') {
            // For name search, we need to use a more complex query
            query = db.collection('users').where('name', '>=', searchValue).where('name', '<=', searchValue + '\uf8ff');
        } else {
            query = db.collection('users').where(searchField, '==', searchValue);
        }
        
        const snapshot = await query.get();
        
        if (snapshot.empty) {
            Swal.fire({
                icon: 'info',
                title: 'পাওয়া যায়নি',
                text: 'এই ' + (searchField === 'name' ? 'নামে' : searchField === 'idCode' ? 'আইডি কোডে' : 'ইমেইলে') + ' কোনো ইউজার পাওয়া যায়নি', // Adjusted for 'idCode'
                confirmButtonColor: '#00a884'
            });
            isSendingRequest = false;
            // Reset buttons
            buttons.forEach(btn => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
            });
            return;
        }
        
        let targetUser = null;
        snapshot.forEach(doc => {
            const userData = doc.data();
            if (searchField === 'name') {
                // For name search, check if the name contains the search value
                if (userData.name.toLowerCase().includes(searchValue.toLowerCase())) {
                    targetUser = userData;
                }
            } else {
                targetUser = userData;
            }
        });
        
        if (!targetUser) {
            Swal.fire({
                icon: 'info',
                title: 'পাওয়া যায়নি',
                text: 'এই ' + (searchField === 'name' ? 'নামে' : searchField === 'idCode' ? 'আইডি কোডে' : 'ইমেইলে') + ' কোনো ইউজার পাওয়া যায়নি', // Adjusted for 'idCode'
                confirmButtonColor: '#00a884'
            });
            isSendingRequest = false;
            // Reset buttons
            buttons.forEach(btn => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
            });
            return;
        }
        
        if (targetUser.uid === currentUser.uid) {
            Swal.fire({
                icon: 'warning',
                title: 'সতর্কতা',
                text: 'আপনি নিজের কাছে ফ্রেন্ড রিকোয়েস্ট পাঠাতে পারবেন না',
                confirmButtonColor: '#00a884'
            });
            isSendingRequest = false;
            // Reset buttons
            buttons.forEach(btn => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
            });
            return;
        }
        
        // Check if already friends
        const chatId = currentUser.uid < targetUser.uid 
            ? `${currentUser.uid}_${targetUser.uid}` 
            : `${targetUser.uid}_${currentUser.uid}`;
            
        const chatDoc = await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).get();
        if (chatDoc.exists) {
            Swal.fire({
                icon: 'info',
                title: 'তথ্য',
                text: 'আপনি ইতিমধ্যে এই ব্যবহারকারীর সাথে চ্যাট করছেন',
                confirmButtonColor: '#00a884'
            });
            isSendingRequest = false;
            // Reset buttons
            buttons.forEach(btn => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
            });
            return;
        }
        
        // Check if request already sent
        const requestDoc = await db.collection('friendRequests').where('from', '==', currentUser.uid).where('to', '==', targetUser.uid).where('status', '==', 'pending').get();
        if (!requestDoc.empty) {
            Swal.fire({
                icon: 'info',
                title: 'তথ্য',
                text: 'আপনি ইতিমধ্যে এই ব্যবহারকারীকে ফ্রেন্ড রিকোয়েস্ট পাঠিয়েছেন',
                confirmButtonColor: '#00a884'
            });
            isSendingRequest = false;
            // Reset buttons
            buttons.forEach(btn => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
            });
            return;
        }
        
        // Send friend request
        await db.collection('friendRequests').add({
            from: currentUser.uid,
            to: targetUser.uid,
            fromName: currentUser.displayName,
            fromPhoto: currentUser.photoURL || DEFAULT_PROFILE_PIC,
            fromIdCode: (await db.collection('users').doc(currentUser.uid).get()).data().idCode || '',
            toName: targetUser.name,
            toPhoto: targetUser.photoURL || DEFAULT_PROFILE_PIC,
            toIdCode: targetUser.idCode || '',
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'pending'
        });
        
        Swal.fire({
            icon: 'success',
            title: 'সফল',
            text: 'ফ্রেন্ড রিকোয়েস্ট সফলভাবে পাঠানো হয়েছে',
            timer: 1500,
            showConfirmButton: false
        });
        
        closeFriendRequestModal();
        
    } catch (error) {
        console.error('Error sending friend request:', error);
        Swal.fire({
            icon: 'error',
            title: 'ত্রুটি',
            text: 'ফ্রেন্ড রিকোয়েস্ট পাঠাতে সমস্যা হয়েছে',
            confirmButtonColor: '#00a884'
        });
    } finally {
        isSendingRequest = false;
        // Reset buttons
        buttons.forEach(btn => {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> রিকোয়েস্ট পাঠান';
        });
    }
}

function openFriendRequestsList() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    document.getElementById('friendRequestsContainer').style.display = 'flex';
    loadFriendRequests();
}

function closeFriendRequestsList() {
    document.getElementById('friendRequestsContainer').style.display = 'none';
}

async function loadFriendRequests() {
    const requestsList = document.getElementById('requestsList');
    requestsList.innerHTML = '<div style="text-align: center; padding: 20px;"><div class="loading-spinner"></div><p style="margin-top: 10px; color: var(--text-secondary);">লোড হচ্ছে...</p></div>';
    
    try {
        const snapshot = await db.collection('friendRequests').where('to', '==', currentUser.uid).where('status', '==', 'pending').get();
        
        if (snapshot.empty) {
            requestsList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 20px;">কোনো ফ্রেন্ড রিকোয়েস্ট নেই</p>';
            // If no requests, do not close the modal automatically, user might want to see the empty state.
            return;
        }
        
        requestsList.innerHTML = '';
        
        snapshot.forEach(doc => {
            const requestData = doc.data();
            const requestItem = document.createElement('div');
            requestItem.className = 'request-item';
            
            requestItem.innerHTML = `
                <img src="${requestData.fromPhoto}" alt="Avatar" class="request-avatar">
                <div class="request-info">
                    <div class="request-name">${requestData.fromName}</div>
                    <div class="request-id"><i class="fas fa-hashtag" style="font-size: 12px;"></i> ${requestData.fromIdCode || 'N/A'}</div>
                </div>
                <div class="request-actions">
                    <button class="request-btn accept-btn" onclick="acceptFriendRequest('${doc.id}', '${requestData.from}', '${requestData.fromName}', '${requestData.fromPhoto}', '${requestData.fromIdCode}')">গ্রহণ করুন</button>
                    <button class="request-btn reject-btn" onclick="rejectFriendRequest('${doc.id}')">প্রত্যাখ্যান করুন</button>
                </div>
            `;
            
            requestsList.appendChild(requestItem);
        });
        
    } catch (error) {
        console.error('Error loading friend requests:', error);
        requestsList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 20px;">লোড করতে সমস্যা হয়েছে</p>';
    }
}

async function acceptFriendRequest(requestId, fromUid, fromName, fromPhoto, fromIdCode) {
    try {
        // Update request status
        await db.collection('friendRequests').doc(requestId).update({
            status: 'accepted'
        });
        
        // Create chat
        const chatId = currentUser.uid < fromUid 
            ? `${currentUser.uid}_${fromUid}` 
            : `${fromUid}_${currentUser.uid}`;
        
        const chatInfoForMe = {
            chatId: chatId,
            friendUid: fromUid,
            friendName: fromName,
            friendEmail: '', // Will be populated separately
            friendPhoto: fromPhoto,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
            unreadCount: 0,
            lastMessage: 'আপনি একটি নতুন চ্যাট শুরু করেছেন',
            lastMessageType: 'text',
            isBlocked: false, // Default: not blocked
            blockedAt: null,
            unblockedAt: null
        };
        
        const chatInfoForFriend = {
            chatId: chatId,
            friendUid: currentUser.uid,
            friendName: currentUser.displayName,
            friendEmail: currentUser.email,
            friendPhoto: currentUser.photoURL || DEFAULT_PROFILE_PIC,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
            unreadCount: 1, // Friend receives a notification
            lastMessage: 'আপনি একটি নতুন চ্যাট শুরু করেছেন',
            lastMessageType: 'text',
            isBlocked: false, // Default: not blocked
            blockedAt: null,
            unblockedAt: null
        };
        
        await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).set(chatInfoForMe, {merge: true}); // Use merge to prevent overwriting other fields if they exist
        await db.collection('users').doc(fromUid).collection('activeChats').doc(chatId).set(chatInfoForFriend, {merge: true});
        
        // Also add an initial message in the chat
        await db.collection('chats').doc(chatId).collection('messages').add({
            text: 'আপনি একটি নতুন চ্যাট শুরু করেছেন',
            senderId: currentUser.uid,
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            read: false,
            type: 'text'
        });


        Swal.fire({
            icon: 'success',
            title: 'সফল',
            text: 'ফ্রেন্ড রিকোয়েস্ট গ্রহণ করা হয়েছে',
            timer: 1500,
            showConfirmButton: false
        }).then(() => {
            // Close the friend requests list modal after showing success message
            closeFriendRequestsList();
        });
        
        loadFriendRequests();
        loadChatList();
        
    } catch (error) {
        console.error('Error accepting friend request:', error);
        Swal.fire({
            icon: 'error',
            title: 'ত্রুটি',
            text: 'ফ্রেন্ড রিকোয়েস্ট গ্রহণ করতে সমস্যা হয়েছে',
            confirmButtonColor: '#00a884'
        });
    }
}

async function rejectFriendRequest(requestId) {
    try {
        await db.collection('friendRequests').doc(requestId).update({
            status: 'rejected'
        });
        
        Swal.fire({
            icon: 'success',
            title: 'সফল',
            text: 'ফ্রেন্ড রিকোয়েস্ট প্রত্যাখ্যান করা হয়েছে',
            timer: 1500,
            showConfirmButton: false
        }).then(() => {
            // Close the friend requests list modal after showing success message
            closeFriendRequestsList();
        });
        
        loadFriendRequests();
        
    } catch (error) {
        console.error('Error rejecting friend request:', error);
        Swal.fire({
            icon: 'error',
            title: 'ত্রুটি',
            text: 'ফ্রেন্ড রিকোয়েস্ট প্রত্যাখ্যান করতে সমস্যা হয়েছে',
            confirmButtonColor: '#00a884'
        });
    }
}

function initializeFriendRequestListener() {
    db.collection('friendRequests').where('to', '==', currentUser.uid).where('status', '==', 'pending')
        .onSnapshot(snapshot => {
            requestCount = snapshot.size;
            updateRequestBadge();
        });
}

function updateRequestBadge() {
    const badge = document.getElementById('requestBadge');
    if (requestCount > 0) {
        badge.style.display = 'flex';
        badge.innerText = requestCount > 99 ? '99+' : requestCount;
    } else {
        badge.style.display = 'none';
    }
}

// 22. Notifications
function initializeNotificationListener() {
    db.collection('users').doc(currentUser.uid).collection('activeChats')
        .onSnapshot(snapshot => {
            let totalUnread = 0;
            snapshot.forEach(doc => {
                const data = doc.data();
                if (data.unreadCount > 0 && !(data.isBlocked || false)) { // Don't count unread from blocked chats
                    totalUnread += data.unreadCount;
                }
            });
            
            notificationCount = totalUnread;
            updateNotificationBadge();
        });
}

function updateNotificationBadge() {
    const badge = document.getElementById('notificationBadge');
    if (notificationCount > 0) {
        badge.style.display = 'flex';
        badge.innerText = notificationCount > 99 ? '99+' : notificationCount;
    } else {
        badge.style.display = 'none';
    }
}

function openNotifications() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    notificationCount = 0;
    updateNotificationBadge();
    Swal.fire('নোটিফিকেশন', 'কোনো নতুন নোটিফিকেশন নেই', 'info');
}

// NEW: Function to initialize incoming call listener
function initializeIncomingCallListener() {
    if (!currentUser) return; // Ensure currentUser is available

    db.collection('calls').where('receiverId', '==', currentUser.uid).onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            const callData = change.doc.data();
            const callId = change.doc.id;

            if (change.type === "added" && callData.status === 'ringing') {
                document.getElementById('callModal').style.display = 'flex';
                document.getElementById('acceptCallBtn').style.display = 'block';
                document.getElementById('callStatus').innerText = "ইনকামিং অডিও কল...";
                // Fetch caller's info for display
                db.collection('users').doc(callData.callerId).get().then(callerDoc => {
                    if (callerDoc.exists) {
                        const callerData = callerDoc.data();
                        document.getElementById('callUserName').innerText = callerData.name;
                        document.getElementById('callUserAvatar').src = callerData.photoURL || DEFAULT_PROFILE_PIC;
                    }
                });
                currentChatId = callId; // Set currentChatId to the call's document ID
            } else if (change.type === "modified") {
                if (callData.status === 'accepted' && callData.acceptedBy === currentUser.uid) {
                     document.getElementById('callStatus').innerText = "কথা বলুন...";
               
                } else if (callData.status === 'ended') {
                    stopStream();
                }
            } else if (change.type === "removed") {
                stopStream();
            }
        });
    });
}
 

// NEW: Call control functions
async function endCall() {
    if (currentChatId) {
        // Update call status to 'ended' so both sides know to terminate
        await db.collection('calls').doc(currentChatId).update({
            status: 'ended',
            endTime: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(error => console.error("Error ending call document:", error));
    }
    stopStream();
}

function stopStream() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null; // Clear stream reference
    }
 
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    document.getElementById('callModal').style.display = 'none';
    document.getElementById('acceptCallBtn').style.display = 'none';
    document.getElementById('remoteAudio').srcObject = null; // Clear remote audio
}

// NEW: Function to accept an incoming call (placeholder)
async function acceptCall() {
    if (!currentChatId || !currentUser) {
         Swal.fire('Error', 'কল গ্রহণ করতে সমস্যা হয়েছে।', 'error');
         return;
    }

    // Update call status in Firestore
    const callRef = db.collection('calls').doc(currentChatId);
    try {
        // Get microphone permission
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true });

        await callRef.update({
            status: 'accepted',
            acceptedBy: currentUser.uid,
            acceptTime: firebase.firestore.FieldValue.serverTimestamp()
        });

        document.getElementById('callStatus').innerText = "কথা বলুন...";
        document.getElementById('acceptCallBtn').style.display = 'none'; // Hide accept button


    } catch (err) {
        console.error("Error accepting call and getting audio:", err);
        Swal.fire('Error', 'মাইক্রোফোন পারমিশন প্রয়োজন!', 'error');
        await callRef.update({ status: 'ended', reason: 'mic_permission_denied' }); // End call if permission denied
        stopStream();
    }
}

function openChatOptions() {
    // Check if user is blocked
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }
    
    Swal.fire('তথ্য', 'চ্যাট অপশন শীঘ্রই আসছে', 'info');
}

// --- NEW: Chat List Item Options (Block/Unblock/Delete) ---
function openChatListItemOptions(chatId, friendUid, friendName, isBlocked) {
    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

 
    const isSelfChat = chatId.startsWith('self_');

    chatOptionsTargetChatId = chatId;
    chatOptionsTargetFriendUid = friendUid;
    chatOptionsTargetFriendName = friendName;
    chatOptionsTargetFriendBlockedStatus = isBlocked;

    const blockUnblockOptionDiv = document.getElementById('blockUnblockOption');
    blockUnblockOptionDiv.innerHTML = ''; // Clear previous content

    if (isBlocked) {
        blockUnblockOptionDiv.innerHTML = `<i class="fas fa-unlock-alt"></i> ${friendName} কে আনব্লক করুন`;
        blockUnblockOptionDiv.onclick = () => unblockUser(friendUid, friendName, chatId);
        blockUnblockOptionDiv.style.display = isSelfChat ? 'none' : 'flex'; // Hide for self-chat
    } else {
        blockUnblockOptionDiv.innerHTML = `<i class="fas fa-ban"></i> ${friendName} কে ব্লক করুন`;
        blockUnblockOptionDiv.onclick = () => blockUser(friendUid, friendName, chatId);
        blockUnblockOptionDiv.style.display = isSelfChat ? 'none' : 'flex'; // Hide for self-chat
    }

    // Hide/Show "Pin" and "Mute" for self-chat as well (if needed, currently they are always shown for now)
    document.querySelector('.chat-list-item-option i.fa-thumbtack').parentNode.style.display = isSelfChat ? 'flex' : 'flex'; // Keep for self-chat
    document.querySelector('.chat-list-item-option i.fa-volume-mute').parentNode.style.display = isSelfChat ? 'flex' : 'flex'; // Keep for self-chat

    // Adjust display for the Delete Chat option for self-chat
    const deleteChatOptionDiv = document.querySelector('.chat-list-item-option i.fa-trash-alt').parentNode;
    deleteChatOptionDiv.onclick = () => deleteChat(chatOptionsTargetChatId, chatOptionsTargetFriendUid, chatOptionsTargetFriendName);
    deleteChatOptionDiv.style.display = 'flex'; // Always allow deleting a self-chat

    document.getElementById('chatListItemOptionsModal').style.display = 'flex';
}

function closeChatListItemOptionsModal() {
    document.getElementById('chatListItemOptionsModal').style.display = 'none';
    chatOptionsTargetChatId = null;
    chatOptionsTargetFriendUid = null;
    chatOptionsTargetFriendName = null;
    chatOptionsTargetFriendBlockedStatus = false;
}

function handleChatOption(action) {
    closeChatListItemOptionsModal(); // Close the modal first
    // Placeholder for other actions
    Swal.fire('তথ্য', `${action} অপশন শীঘ্রই আসছে`, 'info');
}

async function blockUser(friendUid, friendName, chatId) {
    closeChatListItemOptionsModal(); // Close the options menu

    Swal.fire({
        title: `${friendName} কে ব্লক করবেন?`,
        text: "যদি আপনি এই ব্যবহারকারীকে ব্লক করেন, তাহলে তারা আপনাকে মেসেজ, কল বা আপনার প্রোফাইল খুঁজে পাবে না। আমরা তাদের জানাবো না যে আপনি তাদের ব্লক করেছেন।",
        imageUrl: (await db.collection('users').doc(friendUid).get()).data().photoURL || DEFAULT_PROFILE_PIC,
        imageWidth: 80,
        imageHeight: 80,
        imageAlt: friendName,
        showCancelButton: true,
        confirmButtonColor: '#ff4d4d', // Red for block
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'হ্যাঁ, ব্লক করুন',
        cancelButtonText: 'বাতিল করুন'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).update({
                    isBlocked: true,
                    blockedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    unblockedAt: null // Clear unblockedAt if re-blocking
                });
                
                Swal.fire({
                    icon: 'success',
                    title: 'ব্লক করা হয়েছে',
                    text: `আপনি ${friendName} কে ব্লক করেছেন।`,
                    timer: 2000,
                    showConfirmButton: false
                });
                
                // Update current chat UI if this is the active chat
                if (currentChatId === chatId) {
                    currentFriendBlockedStatus = true;
                    loadChatInterface(chatId, {
                        uid: friendUid,
                        name: friendName,
                        photoURL: (await db.collection('users').doc(friendUid).get()).data().photoURL || DEFAULT_PROFILE_PIC,
                        isBlocked: true
                    });
                }
                
                loadChatList(); // Refresh chat list
            } catch (error) {
                console.error("Error blocking user:", error);
                Swal.fire('ত্রুটি', 'ব্লক করতে সমস্যা হয়েছে', 'error');
            }
        }
    });
}

async function unblockUser(friendUid, friendName, chatId) {
    closeChatListItemOptionsModal(); // Close the options menu

    Swal.fire({
        title: `${friendName} কে আনব্লক করবেন?`,
        text: `আনব্লক করলে ${friendName} আপনাকে মেসেজ বা কল করতে পারবে। আপনি ৪৮ ঘণ্টার জন্য আবার ব্লক করতে পারবেন না।`,
        imageUrl: (await db.collection('users').doc(friendUid).get()).data().photoURL || DEFAULT_PROFILE_PIC,
        imageWidth: 80,
        imageHeight: 80,
        imageAlt: friendName,
        showCancelButton: true,
        confirmButtonColor: '#00a884', // Green for unblock
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'হ্যাঁ, আনব্লক করুন',
        cancelButtonText: 'বাতিল করুন'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).update({
                    isBlocked: false,
                    blockedAt: null,
                    unblockedAt: firebase.firestore.FieldValue.serverTimestamp() // Store unblock time for potential re-block restriction
                });
                
                Swal.fire({
                    icon: 'success',
                    title: 'আনব্লক করা হয়েছে',
                    text: `${friendName} এখন আনব্লক করা হয়েছে।`,
                    timer: 2000,
                    showConfirmButton: false
                });

                // Update current chat UI if this is the active chat
                if (currentChatId === chatId) {
                    currentFriendBlockedStatus = false;
                    loadChatInterface(chatId, {
                        uid: friendUid,
                        name: friendName,
                        photoURL: (await db.collection('users').doc(friendUid).get()).data().photoURL || DEFAULT_PROFILE_PIC,
                        isBlocked: false
                    });
                }
                
                loadChatList(); // Refresh chat list
            } catch (error) {
                console.error("Error unblocking user:", error);
                Swal.fire('ত্রুটি', 'আনব্লক করতে সমস্যা হয়েছে', 'error');
            }
        }
    });
}

  
async function unblockUserFromChatWindow() {
    if (currentChatId && currentFriendUid && currentFriendBlockedStatus) {
        const friendName = document.getElementById('friendName').innerText;
        await unblockUser(currentFriendUid, friendName, currentChatId);
    }
}

// --- NEW: Delete Chat Function ---
async function deleteChat(chatId, friendUid, friendName) {
    closeChatListItemOptionsModal(); // Close the options menu

    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

    Swal.fire({
        title: 'চ্যাট ডিলিট করবেন?',
        text: `${friendName} এর সাথে আপনার চ্যাট ইতিহাস স্থায়ীভাবে মুছে ফেলা হবে। এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ff4d4d', // Red for delete
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'হ্যাঁ, ডিলিট করুন',
        cancelButtonText: 'বাতিল করুন'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                Swal.fire({
                    title: 'ডিলিট করা হচ্ছে...',
                    html: 'দয়া করে অপেক্ষা করুন',
                    allowOutsideClick: false,
                    didOpen: () => { Swal.showLoading(); }
                });

                // 1. Delete chat from current user's activeChats
                await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(chatId).delete();

           
                const friendChatRef = db.collection('users').doc(friendUid).collection('activeChats').doc(chatId);
                const friendChatDoc = await friendChatRef.get();

                if (friendUid !== currentUser.uid && friendChatDoc.exists) {
                    await friendChatRef.update({
                        lastMessage: 'Chat deleted by ' + currentUser.displayName,
                        lastMessageType: 'system_chat_deleted',
                        lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                        unreadCount: firebase.firestore.FieldValue.increment(1) // Increment unread for friend if they haven't seen it
                    });
                }

                // 3. Delete all messages in the chat
                const messagesRef = db.collection('chats').doc(chatId).collection('messages');
                const messagesSnapshot = await messagesRef.get();
                const batch = db.batch();

                if (!messagesSnapshot.empty) {
                    messagesSnapshot.docs.forEach(doc => {
                        batch.delete(doc.ref);
                    });
                    await batch.commit();
                }
                
                await db.collection('chats').doc(chatId).delete().catch(e => console.log("Parent chat doc not found or error deleting:", e));

                Swal.fire({
                    icon: 'success',
                    title: 'সফল',
                    text: 'চ্যাট সফলভাবে ডিলিট করা হয়েছে।',
                    timer: 2000,
                    showConfirmButton: false
                });

                // Close current chat window if it was the deleted one
                if (currentChatId === chatId) {
                    closeChatMobile(); // This also resets currentChatId and currentFriendUid
                    document.getElementById('welcomeScreen').style.display = 'flex'; // Show welcome screen
                }
                loadChatList(); // Refresh chat list
            } catch (error) {
                console.error("Error deleting chat:", error);
                Swal.fire('ত্রুটি', 'চ্যাট ডিলিট করতে সমস্যা হয়েছে', 'error');
            }
        }
    });
}


// 24. Utility Functions
function formatTime(timestamp) {
    if (!timestamp) return '';
    
    const date = timestamp.toDate();
    const now = new Date();
    const diff = now - date;
    
    if (diff < 24 * 60 * 60 * 1000) {
        return date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    }
    
    if (diff < 7 * 24 * 60 * 60 * 1000) {
        return date.toLocaleDateString([], {weekday: 'short'});
    }
    
    return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
}

window.addEventListener('beforeunload', () => {
    if (currentUser) {
        db.collection('users').doc(currentUser.uid).update({
            online: false,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
});

window.addEventListener('load', () => {
    initAvatarGrid();
    if (window.location.hash === '#self' && currentUser) { // Make sure currentUser is loaded before opening self chat
        openSelfChat();
    } else if (currentUser) {
        initializeIncomingCallListener(); 
    }
});


window.addEventListener('click', (event) => {
    if (event.target === document.getElementById('friendRequestModal')) {
        closeFriendRequestModal();
    }
    if (event.target === document.getElementById('friendRequestsContainer')) {
        closeFriendRequestsList();
    }
    if (event.target === document.getElementById('profileModal')) {
        closeProfileModal();
    }
    if (event.target === document.getElementById('avatarGalleryModal')) {
        closeAvatarGallery();
    }
    if (event.target === document.getElementById('chatListItemOptionsModal')) {
        closeChatListItemOptionsModal();
    }
   
});


// 1. ছবি ছোট করার ফাংশন
async function compressImage(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 800; // Max width for the compressed image
                let width = img.width;
                let height = img.height;
                if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.7); // 0.7 quality for JPEG
            };
        };
    });
}

   
async function handleImageUpload(event) {
    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

    // Check if current friend is blocked by the current user
    if (currentFriendBlockedStatus) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনি এই ব্যবহারকারীকে ব্লক করেছেন। ছবি পাঠানো সম্ভব নয়।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

    const file = event.target.files[0];
    if (!file) return;

    if (!currentChatId) {
        Swal.fire('ত্রুটি', 'একটি চ্যাট নির্বাচন করুন', 'error');
        return;
    }

    Swal.fire({ 
        title: 'ছবি পাঠানো হচ্ছে...', 
        html: 'দয়া করে অপেক্ষা করুন', // Added html for better user experience
        allowOutsideClick: false, 
        didOpen: () => { Swal.showLoading(); } 
    });

    try {
        const compressedBlob = await compressImage(file);
        const formData = new FormData();
        formData.append("image", compressedBlob);

 
        const response = await fetch(`https://api.imgbb.com/1/upload?key=42f7cf98ce86f5d6156e5f335ea8aa08`, {
            method: "POST",
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            const imageUrl = data.data.url;
            
            const messageData = {
                senderId: currentUser.uid,
                type: 'image', // মেসেজের ধরণ image
                content: imageUrl, // ছবিতে URL
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            };

            await db.collection('chats').doc(currentChatId).collection('messages').add(messageData);
            
            // Update last message in active chats for both users
            const friendUid = currentChatId.replace(currentUser.uid, '').replace('_', '');
            const lastMessageText = '<i class="fas fa-image"></i> ছবি'; // Display as "Image" in chat list

            await db.collection('users').doc(currentUser.uid).collection('activeChats').doc(currentChatId).update({ 
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                lastMessage: lastMessageText,
                lastMessageType: 'image'
            });
            
            if (!currentChatId.startsWith('self_')) {
                const friendChatDoc = await db.collection('users').doc(friendUid).collection('activeChats').doc(currentChatId).get();
                const currentUnreadCount = friendChatDoc.exists ? (friendChatDoc.data().unreadCount || 0) : 0;
                
                await db.collection('users').doc(friendUid).collection('activeChats').doc(currentChatId).update({ 
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                    lastMessage: lastMessageText,
                    lastMessageType: 'image',
                    unreadCount: currentUnreadCount + 1
                });
            }
            
            Swal.close(); // Close the loading SweetAlert
            Swal.fire({ // Show success message
                icon: 'success',
                title: 'সফল',
                text: 'ছবি সফলভাবে পাঠানো হয়েছে!',
                timer: 1500,
                showConfirmButton: false
            });
        } else {
            Swal.fire('ত্রুটি', 'ImgBB আপলোডে সমস্যা: ' + (data.error ? data.error.message : 'অজানা ত্রুটি'), 'error');
        }
    } catch (err) {
        console.error("ছবি আপলোড করতে সমস্যা হয়েছে:", err);
        Swal.fire('Error', 'ছবি আপলোড করতে সমস্যা হয়েছে!', 'error');
    } finally {
        // Clear the input file selection
        event.target.value = '';
    }
}

// NEW: Function to handle direct profile image upload
async function handleProfileImageUpload(event) {
    // Check if user is blocked (by admin)
    if (isUserBlocked) {
        Swal.fire({
            icon: 'error',
            title: 'ব্লক করা হয়েছে',
            text: 'আপনার অ্যাকাউন্ট ব্লক করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
            confirmButtonColor: '#00a884'
        });
        return;
    }

    const file = event.target.files[0];
    if (!file) return;

    Swal.fire({
        title: 'প্রোফাইল ছবি আপলোড হচ্ছে...',
        html: 'দয়া করে অপেক্ষা করুন',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        const compressedBlob = await compressImage(file);
        const formData = new FormData();
        formData.append("image", compressedBlob);

        const response = await fetch(`https://api.imgbb.com/1/upload?key=42f7cf98ce86f5d6156e5f335ea8aa08`, { // Using the same ImgBB key
            method: "POST",
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            const imageUrl = data.data.url;

            // 1. Update Firebase Authentication profile
            await currentUser.updateProfile({
                photoURL: imageUrl
            });

            // 2. Update Firestore user document
            await db.collection('users').doc(currentUser.uid).update({
                photoURL: imageUrl
            });

            // 3. Update UI elements
            document.getElementById('myAvatar').src = imageUrl;
            document.getElementById('profileAvatar').src = imageUrl;

            // If in self chat, update header avatar
            if (currentChatId && currentChatId.startsWith('self_')) {
                document.getElementById('friendAvatar').src = imageUrl;
            }

            Swal.fire({
                icon: 'success',
                title: 'সফল',
                text: 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!',
                timer: 1500,
                showConfirmButton: false
            });

            closeProfileModal(); // Close profile modal after successful upload
            loadChatList(); // Refresh chat list to update any display of user's own avatar there

        } else {
            Swal.fire('ত্রুটি', 'ছবি আপলোডে সমস্যা: ' + (data.error ? data.error.message : 'অজানা ত্রুটি'), 'error');
        }
    } catch (err) {
        console.error("প্রোফাইল ছবি আপলোড করতে সমস্যা হয়েছে:", err);
        Swal.fire('Error', 'প্রোফাইল ছবি আপলোড করতে সমস্যা হয়েছে!', 'error');
    } finally {
        // Clear the input file selection
        event.target.value = '';
    }
}