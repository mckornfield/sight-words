/* Word lists and the audio file naming rule, shared by the game (app.js) and the recorder (tools/record.html). */
window.WQ={
LISTS:{
 pre:{name:"Pre-primer (40)",w:"a and away big blue can come down find for funny go help here I in is it jump little look make me my not one play red run said see the three to two up we where yellow you"},
 pri:{name:"Primer (52)",w:"all am are at ate be black brown but came did do eat four get good have he into like must new no now on our out please pretty ran ride saw say she so soon that there they this too under want was well went what white who will with yes"},
 g1:{name:"First grade (41)",w:"after again an any as ask by could every fly from give going had has her him his how just know let live may of old once open over put round some stop take thank them then think walk were when"}
},
// "I" -> "i", "they're" -> "they_re": the mp3 for a word lives at audio/<audioName>.mp3
audioName:function(w){return String(w).toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"")||"word"}
};
