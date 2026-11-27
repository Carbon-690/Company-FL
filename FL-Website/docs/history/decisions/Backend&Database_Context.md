We have completed most of the frontend development , now we need to move to the backend and database architecture planning .

# Digital Artifacts

are the separate cloudfare pages that are hosted within the same domain , for eg for a valentine gift we have valentine.foreverlink.online .

Each digital artifact i.e. cloudfare pages act as a template . When someone buy a gift/product and personalize it then its personalized information is stored in the database which linked to a speacial hash . The digital aretifact's sharing link that generated after paymnet fulfillment contains this hash , for eg : " valentine.foreverlink.online/fl287$^82#$38@3uiyws9yZ@ " .  
We will code the digital artifact in such a way so that it look for the hash from the link and then request the personalized data through this hash .

We will also add a additional feature where if the user wanted then he can set up the lock for the digital artifact . If the user setup the lock for the digital artifact than we don't need to generate any hash . The user will get the original link of the digital artifact as the sharing link i.e. valentine.foreverlink.online . When the user open this link than the artifact will ask the pin , and then it searches any personalized filed linked to that pin .  
So if a digital artifact has a pin then there is not need to generate the hash and linked it to the personalized data . Instead the pin will be linked to the personalized data . 





Evaluate this digital gift architectural design . How much effective is this ?


