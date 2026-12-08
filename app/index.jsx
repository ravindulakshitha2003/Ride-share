import { StyleSheet, Text, View } from 'react-native'
import React from 'react'
import { Link } from 'expo-router'
import { useRouter } from "expo-router";

const index = () => {

  const router = useRouter();

  return (
    <View style={{flex : 1 , alignItems : 'center', justifyContent: 'center'}}>

      {/* <Text>index</Text> */}
      <Link href={'/login'} > login  </Link>

      
      
      <Link href={'/register'} > register  </Link>




      <Link href={'/publish-ride'} > publish-ride </Link>
{/* 
    <Link href={'/booking'} > booking  </Link> */}

      <Link href={'/profile'} > profile  </Link>
      {/* <Link href={'/Vehicle'} > vehical more details  </Link> */}


     {/* <Link href={'/notifications_old'} > notifications4  </Link>
     <Link href={'/notifications'} > notifications new  </Link> */}

           {/* TEMP: Ratings & reviews test links */}
      <Link href={'/reviews'} > My reviews  </Link>
      {/* <Link href={'/reviews?tab=written'} > Reviews I wrote  </Link>
      <Link href={'/write-review?bookingId=bk-1'} > Write review  </Link>
      <Link href={'/write-review?bookingId=bk-w1'} > Edit review  </Link>
      <Link href={'/write-review?bookingId=pending-1'} > Review not allowed  </Link> */}


     

  
      
      
        <Link href={'/index2'} >  Landing Page  </Link>

{/* 
    <Link href={'/IncomingRequestsScreen'} >IncomingRequestsScreen  </Link>
 <Link href={'/RequestDetailsScreen'} >RequestDetailsScreen </Link> */}
{/*     
       <Link href={'/OsrmRouteScreen'} > vehical more details 1 </Link>
       <Link href={'/RouteSelectScreen'} > vehical more details2  </Link>
      <Link href={'/NotificationScreen'} > notification  </Link> */}

    </View>
  )
}

export default index

const styles = StyleSheet.create({
  
})